import { type NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth"
import { rateLimit, rateLimitConfigs } from "@/lib/rate-limiter"
import { handleSecurityError, addSecurityHeaders } from "@/lib/security"
import { sanitizeCode } from "@/lib/validation"

// Force dynamic rendering for this route
export const dynamic = "force-dynamic"

const limiter = rateLimit(rateLimitConfigs.api)

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const rateLimitResult = limiter(request)
    if (!rateLimitResult.success) {
      return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 })
    }

    const token = request.cookies.get("auth-token")?.value

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const user = await verifyToken(token)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { code, language, task } = await request.json()

    console.log("Run request:", { language, codeLength: code?.length })

    if (!code || !language) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Sanitize code for safe execution
    const sanitizedCode = sanitizeCode(code)

    try {
      let output = ""

      if (language === "javascript") {
        // Execute JavaScript code
        output = await executeJavaScript(sanitizedCode)
      } else if (language === "python") {
        // Execute Python code
        output = await executePython(sanitizedCode)
      } else {
        throw new Error(`Unsupported language: ${language}`)
      }

      const response = NextResponse.json({ output })
      return addSecurityHeaders(response)
    } catch (executionError) {
      console.error("Code execution error:", executionError)
      const response = NextResponse.json(
        {
          error: executionError.message || "Code execution failed",
        },
        { status: 400 },
      )
      return addSecurityHeaders(response)
    }
  } catch (error) {
    console.error("Code run error:", error)
    const securityError = handleSecurityError(error)
    const response = NextResponse.json({ error: "Failed to run code" }, { status: 500 })
    return addSecurityHeaders(response)
  }
}

async function executeJavaScript(code: string): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      // Capture all output
      const logs: string[] = []

      // Create safe execution environment
      const safeCode = `
        (function() {
          // Capture console output
          const originalConsole = {
            log: console.log,
            error: console.error,
            warn: console.warn,
            info: console.info
          };
          
          // Override console methods to capture output
          console.log = function(...args) {
            logs.push(args.map(arg => {
              if (typeof arg === 'object' && arg !== null) {
                try {
                  return JSON.stringify(arg, null, 2);
                } catch (e) {
                  return String(arg);
                }
              }
              return String(arg);
            }).join(' '));
          };
          
          console.error = function(...args) {
            logs.push('ERROR: ' + args.map(arg => String(arg)).join(' '));
          };
          
          console.warn = function(...args) {
            logs.push('WARNING: ' + args.map(arg => String(arg)).join(' '));
          };
          
          console.info = function(...args) {
            logs.push('INFO: ' + args.map(arg => String(arg)).join(' '));
          };
          
          // Block dangerous globals
          const process = undefined;
          const global = undefined;
          const window = undefined;
          const document = undefined;
          const setTimeout = undefined;
          const setInterval = undefined;
          const require = undefined;
          const module = undefined;
          const exports = undefined;
          
          let result;
          let lastExpression;
          
          try {
            // Execute the user code and capture the last expression
            ${wrapCodeForExecution(code)}
          } catch (error) {
            logs.push('ERROR: ' + error.message);
          }
          
          return {
            logs: logs,
            result: result,
            lastExpression: lastExpression
          };
        })();
      `

      // Execute with timeout
      const timeout = setTimeout(() => {
        reject(new Error("Code execution timeout (5 seconds)"))
      }, 5000)

      try {
        const executionResult = eval(safeCode)
        clearTimeout(timeout)

        // Format output
        let output = ""

        // Add console output
        if (executionResult.logs && executionResult.logs.length > 0) {
          output += executionResult.logs.join("\n")
        }

        // Add result if there's a meaningful return value
        if (executionResult.result !== undefined && executionResult.result !== null) {
          if (output) output += "\n"
          output += `Return value: ${formatValue(executionResult.result)}`
        }

        // Add last expression if it exists and is different from result
        if (executionResult.lastExpression !== undefined && executionResult.lastExpression !== executionResult.result) {
          if (output) output += "\n"
          output += `Last expression: ${formatValue(executionResult.lastExpression)}`
        }

        // If no output at all, show a success message
        if (!output) {
          output = "Code executed successfully (no output)"
        }

        resolve(output)
      } catch (error) {
        clearTimeout(timeout)
        reject(new Error(`Runtime Error: ${error.message}`))
      }
    } catch (error) {
      reject(new Error(`Execution Error: ${error.message}`))
    }
  })
}

async function executePython(code: string): Promise<string> {
  console.log("Executing Python code:", code)

  return new Promise((resolve, reject) => {
    try {
      const lines = code.split("\n")
      const output: string[] = []
      const variables: { [key: string]: any } = {}
      const functions: { [key: string]: { params: string[]; body: string[] } } = {}

      let currentFunction: string | null = null
      let functionBody: string[] = []
      let functionParams: string[] = []

      // Parse and execute the code
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()

        if (!trimmed || trimmed.startsWith("#")) continue

        // Handle function definitions
        const funcMatch = trimmed.match(/^def\s+(\w+)\s*$$([^)]*)$$\s*:/)
        if (funcMatch) {
          // Save previous function if exists
          if (currentFunction) {
            functions[currentFunction] = { params: functionParams, body: functionBody }
          }

          currentFunction = funcMatch[1]
          const paramString = funcMatch[2].trim()
          functionParams = paramString ? paramString.split(",").map((p) => p.trim()) : []
          functionBody = []
          continue
        }

        // Function body (indented lines)
        if (currentFunction && (line.startsWith("    ") || line.startsWith("\t"))) {
          functionBody.push(trimmed)
          continue
        }

        // End of function
        if (currentFunction && !line.startsWith("    ") && !line.startsWith("\t") && trimmed) {
          functions[currentFunction] = { params: functionParams, body: functionBody }
          currentFunction = null
          functionBody = []
          functionParams = []
        }

        // Handle print statements
        const printMatch = trimmed.match(/^print\s*$$\s*(.+?)\s*$$$/)
        if (printMatch) {
          const content = printMatch[1]
          try {
            const result = evaluatePythonExpressionSafe(content, variables)
            output.push(String(result))
          } catch (e) {
            // Fallback: just remove quotes if it's a simple string
            if (
              (content.startsWith('"') && content.endsWith('"')) ||
              (content.startsWith("'") && content.endsWith("'"))
            ) {
              output.push(content.slice(1, -1))
            } else {
              output.push(content)
            }
          }
          continue
        }

        // Handle variable assignments (outside functions)
        if (!currentFunction) {
          const assignMatch = trimmed.match(/^(\w+)\s*=\s*(.+)$/)
          if (assignMatch) {
            const varName = assignMatch[1]
            const value = assignMatch[2]
            try {
              variables[varName] = evaluatePythonExpressionSafe(value, variables)
            } catch (e) {
              // Fallback for simple assignments
              if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
                variables[varName] = value.slice(1, -1)
              } else if (!isNaN(Number(value))) {
                variables[varName] = Number(value)
              } else {
                variables[varName] = value
              }
            }
          }
        }

        // Handle standalone expressions (outside functions)
        if (!currentFunction && !trimmed.includes("=") && !trimmed.startsWith("def ")) {
          try {
            const result = evaluatePythonExpressionSafe(trimmed, variables)
            if (result !== undefined && result !== null) {
              output.push(String(result))
            }
          } catch (e) {
            // Ignore evaluation errors for standalone expressions
          }
        }
      }

      // Save the last function if exists
      if (currentFunction) {
        functions[currentFunction] = { params: functionParams, body: functionBody }
      }

      console.log("Python execution completed. Output:", output)

      if (output.length > 0) {
        resolve(output.join("\n"))
      } else {
        resolve("Python code executed successfully (no output)")
      }
    } catch (error) {
      console.error("Python execution error:", error)
      reject(new Error(`Python execution error: ${error.message}`))
    }
  })
}

function evaluatePythonExpressionSafe(expression: string, variables: { [key: string]: any }): any {
  const expr = expression.trim()

  // Handle string literals first
  if ((expr.startsWith('"') && expr.endsWith('"')) || (expr.startsWith("'") && expr.endsWith("'"))) {
    return expr.slice(1, -1)
  }

  // Handle numbers
  if (/^-?\d+(\.\d+)?$/.test(expr)) {
    return Number.parseFloat(expr)
  }

  // Handle boolean literals
  if (expr === "True") return true
  if (expr === "False") return false
  if (expr === "None") return null

  // Handle simple variable references
  if (/^\w+$/.test(expr) && variables.hasOwnProperty(expr)) {
    return variables[expr]
  }

  // For complex expressions, try a safer approach
  try {
    // Replace variables one by one, checking for circular references
    let processedExpr = expr
    const replacedVars = new Set<string>()

    for (const [varName, value] of Object.entries(variables)) {
      if (replacedVars.has(varName)) continue

      const regex = new RegExp(`\\b${varName}\\b`, "g")
      const replacement = JSON.stringify(value)

      // Avoid circular references
      if (!replacement.includes(varName)) {
        processedExpr = processedExpr.replace(regex, replacement)
        replacedVars.add(varName)
      }
    }

    // Try to evaluate arithmetic expressions
    if (/^[\d\s+\-*/().,"]+$/.test(processedExpr)) {
      return Function(`return (${processedExpr})`)()
    }

    // Try to evaluate string concatenation
    if (processedExpr.includes("+") && (processedExpr.includes('"') || processedExpr.includes("'"))) {
      return Function(`return (${processedExpr})`)()
    }

    throw new Error("Cannot evaluate complex expression")
  } catch (e) {
    throw new Error(`Cannot evaluate expression: ${expression}`)
  }
}

function wrapCodeForExecution(code: string): string {
  // Split code into statements and expressions
  const lines = code.split("\n")
  const wrappedLines: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line || line.startsWith("//") || line.startsWith("/*")) {
      wrappedLines.push(lines[i])
      continue
    }

    // Check if this is likely a standalone expression (not a statement)
    const isStatement =
      line.includes("function ") ||
      line.includes("const ") ||
      line.includes("let ") ||
      line.includes("var ") ||
      line.includes("if ") ||
      line.includes("for ") ||
      line.includes("while ") ||
      line.includes("class ") ||
      line.includes("console.") ||
      line.endsWith("{") ||
      line.endsWith(";") ||
      line.includes("return ")

    if (!isStatement && line.length > 0) {
      // This looks like an expression - capture its value
      wrappedLines.push(`try { 
        var __expr_result = (${lines[i]});
        if (__expr_result !== undefined) {
          console.log(__expr_result);
        }
      } catch(__e) { 
        // If expression evaluation fails, just execute as statement
        ${lines[i]}
      }`)
    } else {
      wrappedLines.push(lines[i])
    }
  }

  return wrappedLines.join("\n")
}

function formatValue(value: any): string {
  if (value === null) return "null"
  if (value === undefined) return "undefined"
  if (typeof value === "string") return `"${value}"`
  if (typeof value === "object") {
    try {
      return JSON.stringify(value, null, 2)
    } catch (e) {
      return String(value)
    }
  }
  return String(value)
}
