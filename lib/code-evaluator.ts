interface Task {
  id: string
  title: string
  functionName: string
  testCases: Array<{
    input: any
    expected: any
    description: string
  }>
  points: number
}

interface EvaluationResult {
  passed: boolean
  score: number
  feedback: string
  testResults: Array<{
    passed: boolean
    description: string
    error?: string
  }>
}

export async function evaluateCode(code: string, task: Task, language = "javascript"): Promise<EvaluationResult> {
  console.log(`Evaluating ${language} code:`, code)
  console.log("Task:", task)

  try {
    const testResults = []
    let passedTests = 0

    for (const testCase of task.testCases) {
      try {
        let result: any

        console.log(`Running test case with inputs:`, testCase.input)

        if (language === "python") {
          result = await executePythonCode(code, testCase.input, task.functionName)
        } else {
          result = await executeJavaScriptCode(code, testCase.input, task.functionName)
        }

        console.log(`Test result:`, result, `Expected:`, testCase.expected)

        // Deep comparison for arrays and objects
        const passed = deepEqual(result, testCase.expected)

        testResults.push({
          passed,
          description: sanitizeTestDescription(testCase.description),
          error: passed ? undefined : `Expected ${JSON.stringify(testCase.expected)}, got ${JSON.stringify(result)}`,
        })

        if (passed) passedTests++
      } catch (error) {
        console.error("Test execution error:", error)
        testResults.push({
          passed: false,
          description: sanitizeTestDescription(testCase.description),
          error: `Runtime error: ${error instanceof Error ? error.message.substring(0, 200) : "Unknown error"}`,
        })
      }
    }

    const allPassed = passedTests === task.testCases.length
    const score = allPassed ? task.points : Math.floor((passedTests / task.testCases.length) * task.points * 0.5)

    return {
      passed: allPassed,
      score,
      feedback: allPassed
        ? `Excellent! You passed all ${task.testCases.length} test cases and earned ${task.points} points!`
        : `You passed ${passedTests} out of ${task.testCases.length} test cases. ${getHelpfulFeedback(passedTests, task.testCases.length)}`,
      testResults,
    }
  } catch (error) {
    console.error("Code evaluation error:", error)
    return {
      passed: false,
      score: 0,
      feedback: `Code evaluation failed: ${error instanceof Error ? error.message.substring(0, 100) : "Unknown error"}`,
      testResults: [
        {
          passed: false,
          description: "Code compilation",
          error: error instanceof Error ? error.message.substring(0, 100) : "Unknown error",
        },
      ],
    }
  }
}

async function executeJavaScriptCode(code: string, inputs: any[], functionName: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Code execution timeout"))
    }, 5000)

    try {
      // Create a safe execution environment
      const safeCode = `
        (function() {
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
          
          ${code}
          
          // Try to find and execute the function
          if (typeof ${functionName} === 'function') {
            return ${functionName}(${inputs.map((input) => JSON.stringify(input)).join(", ")});
          }
          
          throw new Error('Function ${functionName} not found or not callable');
        })();
      `

      const result = eval(safeCode)
      clearTimeout(timeout)
      resolve(result)
    } catch (error) {
      clearTimeout(timeout)
      reject(error)
    }
  })
}

async function executePythonCode(code: string, inputs: any[], functionName: string): Promise<any> {
  console.log(`Executing Python function: ${functionName} with inputs:`, inputs)
  console.log("Python code:", code)

  return new Promise((resolve, reject) => {
    try {
      // Parse Python code and extract functions
      const lines = code.split("\n")
      const functions: { [key: string]: { params: string[]; body: string[] } } = {}
      const globalVars: { [key: string]: any } = {}

      let currentFunction: string | null = null
      let functionBody: string[] = []
      let functionParams: string[] = []
      let indentLevel = 0

      // Parse the code line by line
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const trimmed = line.trim()

        if (!trimmed || trimmed.startsWith("#")) continue

        // Detect function definition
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
          indentLevel = line.length - line.trimLeft().length + 4 // Expected indent for function body
          continue
        }

        // Function body (indented lines)
        if (currentFunction && line.length > 0) {
          const lineIndent = line.length - line.trimLeft().length
          if (lineIndent >= indentLevel || trimmed === "") {
            // This line belongs to the function body
            functionBody.push(trimmed)
            continue
          } else {
            // End of function - save it
            functions[currentFunction] = { params: functionParams, body: functionBody }
            currentFunction = null
            functionBody = []
            functionParams = []
          }
        }

        // Global variable assignment (outside functions)
        if (!currentFunction) {
          const assignMatch = trimmed.match(/^(\w+)\s*=\s*(.+)$/)
          if (assignMatch) {
            const varName = assignMatch[1]
            const value = assignMatch[2]
            globalVars[varName] = evaluatePythonExpression(value, {})
          }
        }
      }

      // Save the last function if exists
      if (currentFunction) {
        functions[currentFunction] = { params: functionParams, body: functionBody }
      }

      console.log("Parsed functions:", Object.keys(functions))
      console.log(`Looking for function: ${functionName}`)

      // Execute the target function
      if (!functions[functionName]) {
        throw new Error(
          `Function '${functionName}' not found. Available functions: ${Object.keys(functions).join(", ")}`,
        )
      }

      const func = functions[functionName]
      console.log(`Function ${functionName} params:`, func.params)
      console.log(`Function ${functionName} body:`, func.body)

      const localVars: { [key: string]: any } = { ...globalVars }

      // Set function parameters
      for (let i = 0; i < func.params.length && i < inputs.length; i++) {
        localVars[func.params[i]] = inputs[i]
        console.log(`Set parameter ${func.params[i]} = ${inputs[i]}`)
      }

      // Execute function body
      let result: any = null
      for (const bodyLine of func.body) {
        if (!bodyLine || bodyLine === "pass") continue

        console.log(`Executing line: ${bodyLine}`)

        // Handle return statement
        const returnMatch = bodyLine.match(/^return\s+(.+)/)
        if (returnMatch) {
          result = evaluatePythonExpression(returnMatch[1], localVars)
          console.log(`Return value: ${result}`)
          break
        }

        // Handle variable assignment
        const assignMatch = bodyLine.match(/^(\w+)\s*=\s*(.+)/)
        if (assignMatch) {
          const varName = assignMatch[1]
          const expression = assignMatch[2]
          localVars[varName] = evaluatePythonExpression(expression, localVars)
          console.log(`Set variable ${varName} = ${localVars[varName]}`)
        }

        // Handle other statements (like print, etc.)
        // For now, we'll skip them as we're focused on function execution
      }

      console.log(`Final result: ${result}`)
      resolve(result)
    } catch (error) {
      console.error("Python execution error:", error)
      reject(error)
    }
  })
}

function evaluatePythonExpression(expression: string, variables: { [key: string]: any }): any {
  const expr = expression.trim()
  console.log(`Evaluating expression: ${expr}`)

  // Handle string literals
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

  // Replace variables in expression - FIXED to prevent infinite recursion
  let processedExpr = expr
  for (const [varName, value] of Object.entries(variables)) {
    // Only replace whole word matches and avoid replacing the same variable multiple times
    const regex = new RegExp(`\\b${varName}\\b`, "g")
    const replacement = JSON.stringify(value)

    // Check if replacement would create infinite loop
    if (replacement.includes(varName)) {
      continue // Skip this replacement to avoid recursion
    }

    processedExpr = processedExpr.replace(regex, replacement)
  }

  // Handle arithmetic expressions
  if (/^[\d\s+\-*/().,"]+$/.test(processedExpr)) {
    try {
      return Function(`return (${processedExpr})`)()
    } catch (e) {
      console.log(`Arithmetic evaluation failed for: ${processedExpr}`)
      // Fallback: try the original expression
      if (/^[\d\s+\-*/().,"]+$/.test(expr)) {
        try {
          return Function(`return (${expr})`)()
        } catch (e2) {
          throw new Error(`Cannot evaluate arithmetic expression: ${expression}`)
        }
      }
    }
  }

  // Handle string operations
  if (processedExpr.includes("+") && (processedExpr.includes('"') || processedExpr.includes("'"))) {
    try {
      return Function(`return (${processedExpr})`)()
    } catch (e) {
      throw new Error(`Cannot evaluate string expression: ${expression}`)
    }
  }

  // Handle function calls (basic ones)
  const funcCallMatch = processedExpr.match(/^(\w+)\s*$$([^)]*)$$$/)
  if (funcCallMatch) {
    const funcName = funcCallMatch[1]
    const argsStr = funcCallMatch[2]

    // Handle built-in functions
    if (funcName === "len") {
      const arg = argsStr ? evaluatePythonExpression(argsStr, variables) : ""
      return Array.isArray(arg) ? arg.length : String(arg).length
    }
    if (funcName === "str") {
      const arg = argsStr ? evaluatePythonExpression(argsStr, variables) : ""
      return String(arg)
    }
    if (funcName === "int") {
      const arg = argsStr ? evaluatePythonExpression(argsStr, variables) : "0"
      return Number.parseInt(String(arg))
    }
    if (funcName === "float") {
      const arg = argsStr ? evaluatePythonExpression(argsStr, variables) : "0"
      return Number.parseFloat(String(arg))
    }
  }

  console.log(`Could not evaluate expression: ${expression}`)
  throw new Error(`Cannot evaluate expression: ${expression}`)
}

function deepEqual(a: any, b: any): boolean {
  if (a === b) return true

  if (a == null || b == null) return false

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false
    }
    return true
  }

  if (typeof a === "object" && typeof b === "object") {
    const keysA = Object.keys(a)
    const keysB = Object.keys(b)

    if (keysA.length !== keysB.length) return false

    for (const key of keysA) {
      if (!keysB.includes(key)) return false
      if (!deepEqual(a[key], b[key])) return false
    }
    return true
  }

  return false
}

function getHelpfulFeedback(passed: number, total: number): string {
  const percentage = (passed / total) * 100

  if (percentage === 0) {
    return "Don't give up! Check the requirements and try a different approach."
  } else if (percentage < 50) {
    return "You're on the right track! Review the failing test cases for clues."
  } else if (percentage < 100) {
    return "Almost there! Check the edge cases that might be failing."
  }

  return "Great job!"
}

function sanitizeTestDescription(description: string): string {
  return description
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .substring(0, 200) // Limit length
}
