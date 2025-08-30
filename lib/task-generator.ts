import { GoogleGenAI } from "@google/genai"

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! })

interface Task {
  id: string
  title: string
  description: string
  requirements: string[]
  hints: string[]
  testCases: Array<{
    input: any
    expected: any
    description: string
  }>
  difficulty: number
  points: number
  functionName: string
}

const skillLevelPrompts = {
  Beginner: {
    topics: [
      "creating variables",
      "basic data types (string, number, boolean)",
      "string concatenation",
      "simple if statements",
      "basic for loops",
      "basic while loops",
      "type conversion",
      "simple string methods",
      "basic arithmetic operations",
      "comparing values",
      "working with arrays basics",
      "simple function creation",
    ],
    complexity: "extremely simple, single concept problems for absolute beginners",
    points: "5-15",
    examples: [
      "Create a variable and assign it a value",
      "Use if/else to check a condition",
      "Write a simple for loop",
      "Concatenate two strings",
      "Convert a string to a number",
    ],
  },
  Intermediate: {
    topics: [
      "array methods (push, pop, slice)",
      "object creation and access",
      "nested loops",
      "function parameters and return values",
      "string manipulation methods",
      "basic error handling",
      "working with multiple data types",
      "simple algorithms",
    ],
    complexity: "moderate complexity building on basic concepts",
    points: "20-35",
    examples: [
      "Use array methods to manipulate data",
      "Create and work with objects",
      "Write functions with parameters",
    ],
  },
  Advanced: {
    topics: [
      "advanced array methods (map, filter, reduce)",
      "closures and scope",
      "asynchronous programming basics",
      "complex data structures",
      "algorithm optimization",
      "design patterns",
      "advanced problem solving",
    ],
    complexity: "challenging problems requiring advanced thinking",
    points: "40-60",
    examples: ["Implement complex algorithms", "Work with advanced JavaScript features", "Solve optimization problems"],
  },
}

export async function generateTask(skillLevel: string, completedTasks: string[] = []): Promise<Task> {
  const levelConfig = skillLevelPrompts[skillLevel as keyof typeof skillLevelPrompts] || skillLevelPrompts.Beginner
  const randomTopic = levelConfig.topics[Math.floor(Math.random() * levelConfig.topics.length)]

  const prompt = `
You are a programming instructor creating coding challenges for students. Generate a ${skillLevel.toLowerCase()} level programming task about "${randomTopic}".

IMPORTANT: This task should work in BOTH JavaScript AND Python. Create language-agnostic logic.

Requirements:
- Create a ${levelConfig.complexity}
- Points should be in range ${levelConfig.points}
- The task should be different from these completed tasks: ${completedTasks.join(", ") || "none"}
- Focus on ${skillLevel === "Beginner" ? "basic programming concepts - variables, if/else, loops, strings, numbers, booleans" : "programming fundamentals"}
- Include proper test cases that work for both JavaScript and Python
- For beginners, explain WHAT each concept does, not just HOW to use it

Examples of topics: ${levelConfig.examples?.join(", ") || "basic programming concepts"}

CRITICAL: Make sure the function signature and test cases work identically in both JavaScript and Python.

Please respond with a valid JSON object in this exact format:
{
  "title": "Task Title (make it encouraging for beginners)",
  "description": "Clear, simple description explaining the concept and what the function should do. For beginners, explain WHY this is useful.",
  "requirements": [
    "Very simple, step-by-step requirement 1",
    "Very simple, step-by-step requirement 2", 
    "Very simple, step-by-step requirement 3"
  ],
  "hints": [
    "Encouraging hint that explains the concept",
    "Step-by-step guidance hint",
    "Example or analogy hint"
  ],
  "functionName": "simpleDescriptiveName",
  "testCases": [
    {
      "input": [simple_input],
      "expected": simple_expected_result,
      "description": "Clear description of what should happen"
    },
    {
      "input": [simple_input2],
      "expected": simple_expected_result2,
      "description": "Clear description of what should happen"
    },
    {
      "input": [simple_input3],
      "expected": simple_expected_result3,
      "description": "Clear description of what should happen"
    }
  ],
  "difficulty": ${skillLevel === "Beginner" ? "1-2" : skillLevel === "Intermediate" ? "3-5" : "6-10"},
  "points": ${levelConfig.points.split("-")[0]}-${levelConfig.points.split("-")[1]}
}

Important notes:
- Use very simple test cases (single numbers, short strings, true/false)
- Function names should be very descriptive (like "addTwoNumbers" not "add")
- Test cases should have the same expected results in both JavaScript and Python
- For mathematical operations, ensure results are identical across languages

Generate a programming challenge now.
`

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash-001",
      contents: prompt,
    })

    const text = response.text

    // Extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error("No valid JSON found in AI response")
    }

    const taskData = JSON.parse(jsonMatch[0])

    // Generate a unique ID based on title and timestamp
    const taskId =
      taskData.title
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      Date.now()

    const task: Task = {
      id: taskId,
      title: taskData.title,
      description: taskData.description,
      requirements: taskData.requirements,
      hints: taskData.hints,
      testCases: taskData.testCases,
      difficulty:
        typeof taskData.difficulty === "number"
          ? taskData.difficulty
          : Number.parseInt(taskData.difficulty) ||
            (skillLevel === "Beginner" ? 1 : skillLevel === "Intermediate" ? 3 : 6),
      points:
        typeof taskData.points === "number"
          ? taskData.points
          : Number.parseInt(taskData.points) ||
            (skillLevel === "Beginner" ? 10 : skillLevel === "Intermediate" ? 25 : 45),
      functionName: taskData.functionName,
    }

    return task
  } catch (error) {
    console.error("Error generating task with AI:", error)

    // Fallback to a simple generated task if AI fails
    return generateFallbackTask(skillLevel)
  }
}

function generateFallbackTask(skillLevel: string): Task {
  const fallbackTasks = {
    Beginner: {
      title: "Add Two Numbers",
      description:
        "Functions are like little machines that take inputs and give you outputs. In this challenge, you'll create a function that takes two numbers and adds them together. Think of it like a calculator!",
      requirements: [
        'Create a function called "addTwoNumbers" that takes two parameters: a and b',
        "Add the two numbers together",
        "Return the result of the addition",
      ],
      hints: [
        "In JavaScript: function addTwoNumbers(a, b) { return a + b; }",
        "In Python: def addTwoNumbers(a, b): return a + b",
        "The + operator works the same way in both languages for numbers",
      ],
      functionName: "addTwoNumbers",
      testCases: [
        { input: [2, 3], expected: 5, description: "addTwoNumbers(2, 3) should return 5" },
        { input: [10, 15], expected: 25, description: "addTwoNumbers(10, 15) should return 25" },
        { input: [0, 7], expected: 7, description: "addTwoNumbers(0, 7) should return 7" },
      ],
      difficulty: 1,
      points: 10,
    },
    Intermediate: {
      title: "Find Maximum Number",
      description: "Create a function that finds the largest number in an array of numbers.",
      requirements: [
        'Create a function named "findMaximum" that accepts an array parameter',
        "Find the largest number in the array",
        "Return the maximum value",
      ],
      hints: [
        "You can use a loop to compare each number",
        "Keep track of the current maximum as you iterate",
        "In JavaScript, you can also use Math.max(...array)",
      ],
      functionName: "findMaximum",
      testCases: [
        { input: [[1, 5, 3, 9, 2]], expected: 9, description: "findMaximum([1,5,3,9,2]) should return 9" },
        { input: [[10, 10, 10]], expected: 10, description: "findMaximum([10,10,10]) should return 10" },
        { input: [[-1, -5, -2]], expected: -1, description: "findMaximum([-1,-5,-2]) should return -1" },
      ],
      difficulty: 3,
      points: 25,
    },
    Advanced: {
      title: "Implement Binary Search",
      description: "Create a function that implements the binary search algorithm on a sorted array.",
      requirements: [
        'Create a function named "binarySearch" that accepts a sorted array and a target value',
        "Use binary search algorithm to find the target",
        "Return the index of the target, or -1 if not found",
      ],
      hints: [
        "Binary search works by repeatedly dividing the search space in half",
        "Compare the target with the middle element",
        "Adjust the search boundaries based on the comparison",
      ],
      functionName: "binarySearch",
      testCases: [
        { input: [[1, 3, 5, 7, 9], 5], expected: 2, description: "binarySearch([1,3,5,7,9], 5) should return 2" },
        { input: [[1, 3, 5, 7, 9], 1], expected: 0, description: "binarySearch([1,3,5,7,9], 1) should return 0" },
        { input: [[1, 3, 5, 7, 9], 10], expected: -1, description: "binarySearch([1,3,5,7,9], 10) should return -1" },
      ],
      difficulty: 7,
      points: 45,
    },
  }

  const fallback = fallbackTasks[skillLevel as keyof typeof fallbackTasks] || fallbackTasks.Beginner

  return {
    id: `fallback-${skillLevel.toLowerCase()}-${Date.now()}`,
    ...fallback,
  }
}
