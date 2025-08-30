import { z } from "zod"

// User registration schema
export const userRegistrationSchema = z.object({
  email: z.string().email("Invalid email address").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password too long")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain at least one lowercase letter, one uppercase letter, and one number",
    ),
  name: z.string().min(1, "Name is required").max(100, "Name too long").trim(),
})

// User login schema
export const userLoginSchema = z.object({
  email: z.string().email("Invalid email address").max(255),
  password: z.string().min(1, "Password is required").max(128),
})

// User info schema
export const userInfoSchema = z.object({
  experienceLevel: z.enum(["beginner", "intermediate", "advanced"]),
  programmingLanguages: z.array(z.string()).min(1, "Select at least one programming language"),
  learningGoals: z.array(z.string()).optional(),
  timeCommitment: z.enum(["15-30min", "30-60min", "1-2hours", "2+hours"]).optional(),
})

// Task submission schema
export const taskSubmissionSchema = z.object({
  taskId: z.string().min(1, "Task ID is required"),
  code: z.string().min(1, "Code is required").max(10000, "Code too long"),
  language: z.enum(["javascript", "python"]).default("javascript"),
  timeSpent: z.number().min(0).max(7200000).optional(), // Max 2 hours in milliseconds
})

// Code execution schema
export const codeExecutionSchema = z.object({
  code: z.string().min(1, "Code is required").max(10000, "Code too long"),
  language: z.enum(["javascript", "python"]).default("javascript"),
  task: z
    .object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
    })
    .optional(),
})

// AI help schema
export const aiHelpSchema = z.object({
  question: z.string().min(1, "Question is required").max(1000, "Question too long"),
  code: z.string().max(10000, "Code too long").optional(),
  language: z.enum(["javascript", "python"]).optional(),
  context: z.string().max(2000, "Context too long").optional(),
})

// Progress tracking schema
export const progressSchema = z.object({
  taskId: z.string().min(1),
  completed: z.boolean(),
  timeSpent: z.number().min(0).max(7200000), // Max 2 hours
  attempts: z.number().min(1).max(100),
  hintsUsed: z.number().min(0).max(10),
})

// Sanitize code input to prevent XSS and code injection
export function sanitizeCode(code: string): string {
  if (!code || typeof code !== "string") {
    throw new Error("Invalid code input")
  }

  // Remove potentially dangerous patterns
  const sanitized = code
    // Remove script tags
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    // Remove eval and Function constructor calls
    .replace(/\beval\s*$$[^)]*$$/gi, "")
    .replace(/\bnew\s+Function\s*$$[^)]*$$/gi, "")
    // Remove import/require statements for security
    .replace(/\b(import|require)\s*$$[^)]*$$/gi, "")
    // Remove dangerous globals access
    .replace(/\b(process|global|window|document)\s*\./gi, "")

  // Limit code length
  if (sanitized.length > 10000) {
    throw new Error("Code too long")
  }

  return sanitized.trim()
}

// Validate and sanitize user input
export function validateAndSanitizeInput(input: unknown, schema: z.ZodSchema): any {
  try {
    return schema.parse(input)
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.errors[0]
      throw new Error(firstError?.message || "Validation failed")
    }
    throw new Error("Invalid input")
  }
}

// Email validation
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email) && email.length <= 255
}

// Password strength validation
export function validatePasswordStrength(password: string): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []

  if (password.length < 8) {
    errors.push("Password must be at least 8 characters long")
  }

  if (password.length > 128) {
    errors.push("Password is too long")
  }

  if (!/[a-z]/.test(password)) {
    errors.push("Password must contain at least one lowercase letter")
  }

  if (!/[A-Z]/.test(password)) {
    errors.push("Password must contain at least one uppercase letter")
  }

  if (!/\d/.test(password)) {
    errors.push("Password must contain at least one number")
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

// Sanitize HTML to prevent XSS
export function sanitizeHTML(html: string): string {
  return html
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;")
}

// Rate limiting key generation
export function generateRateLimitKey(identifier: string, action: string): string {
  return `${identifier}:${action}`.replace(/[^a-zA-Z0-9:_-]/g, "_")
}
