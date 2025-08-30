import type { NextRequest } from "next/server"

interface RateLimitEntry {
  count: number
  resetTime: number
}

interface RateLimitStore {
  [key: string]: RateLimitEntry
}

// Use a Map instead of object to avoid prototype pollution
const store = new Map<string, RateLimitEntry>()

export interface RateLimitConfig {
  windowMs: number // Time window in milliseconds
  maxRequests: number // Maximum requests per window
}

export function rateLimit(config: RateLimitConfig) {
  return (request: NextRequest): { success: boolean; remaining: number; resetTime: number } => {
    const ip = getClientIP(request)
    const now = Date.now()
    const key = `${ip}:${request.nextUrl.pathname}`

    // Clean up expired entries periodically (every 100 requests)
    if (Math.random() < 0.01) {
      cleanupExpiredEntries(now)
    }

    // Get or create entry
    let entry = store.get(key)

    // Clean up expired entry
    if (entry && now > entry.resetTime) {
      store.delete(key)
      entry = undefined
    }

    // Initialize new entry
    if (!entry) {
      entry = {
        count: 0,
        resetTime: now + config.windowMs,
      }
    }

    entry.count++
    store.set(key, entry)

    const remaining = Math.max(0, config.maxRequests - entry.count)
    const success = entry.count <= config.maxRequests

    return {
      success,
      remaining,
      resetTime: entry.resetTime,
    }
  }
}

function cleanupExpiredEntries(now: number): void {
  const keysToDelete: string[] = []

  for (const [key, entry] of store.entries()) {
    if (now > entry.resetTime) {
      keysToDelete.push(key)
    }
  }

  for (const key of keysToDelete) {
    store.delete(key)
  }
}

function getClientIP(request: NextRequest): string {
  // Get headers safely without circular references
  const headers = request.headers

  // Check Cloudflare
  const cfConnectingIP = headers.get("cf-connecting-ip")
  if (cfConnectingIP) {
    return cfConnectingIP.trim()
  }

  // Check X-Real-IP
  const realIP = headers.get("x-real-ip")
  if (realIP) {
    return realIP.trim()
  }

  // Check X-Forwarded-For (take first IP)
  const forwarded = headers.get("x-forwarded-for")
  if (forwarded) {
    const firstIP = forwarded.split(",")[0]
    if (firstIP) {
      return firstIP.trim()
    }
  }

  // Fallback to a default IP
  return "127.0.0.1"
}

// Predefined rate limit configurations
export const rateLimitConfigs = {
  auth: { windowMs: 15 * 60 * 1000, maxRequests: 5 }, // 5 requests per 15 minutes
  api: { windowMs: 60 * 1000, maxRequests: 60 }, // 60 requests per minute
  aiHelp: { windowMs: 60 * 1000, maxRequests: 10 }, // 10 requests per minute
  taskGeneration: { windowMs: 60 * 1000, maxRequests: 20 }, // 20 requests per minute
}
