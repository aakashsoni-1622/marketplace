
import { z } from 'zod';

export interface AgentTool {
  name: string;
  description: string;
  inputSchema: z.ZodType;
  parameters: Record<string, unknown>;
  execute: (input: unknown) => Promise<unknown>;
}

export interface ToolExecutionResult {
  toolName: string;
  success: boolean;
  result?: unknown;
  error?: string;
}

export class ToolRegistry {
  private readonly tools = new Map<string, AgentTool>();

  register(tool: AgentTool): void {
    if (this.tools.has(tool.name)) {
      throw new Error(
        `Tool "${tool.name}" is already registered`,
      );
    }

    this.tools.set(tool.name, tool);
  }

  getTool(name: string): AgentTool | undefined {
    return this.tools.get(name);
  }

  getAllTools(): AgentTool[] {
    return Array.from(this.tools.values());
  }

  getToolDescriptions() {
  return this.getAllTools().map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }));
}

  async execute(
    toolName: string,
    rawInput: unknown,
  ): Promise<ToolExecutionResult> {
    const tool = this.tools.get(toolName);

    if (!tool) {
      return {
        toolName,
        success: false,
        error: `Tool "${toolName}" is not registered`,
      };
    }

    try {
      const input = tool.inputSchema.parse(rawInput);
      const result = await tool.execute(input);

      return {
        toolName,
        success: true,
        result,
      };
    } catch (error) {
      return {
        toolName,
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Tool execution failed',
      };
    }
  }
}
