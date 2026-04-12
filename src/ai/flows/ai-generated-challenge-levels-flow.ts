'use server';
/**
 * @fileOverview A Genkit flow for dynamically generating new and challenging bubble configurations for levels in the PopQuest game.
 *
 * - generateChallengeLevel - A function that handles the generation of a new bubble level.
 * - GenerateChallengeLevelInput - The input type for the generateChallengeLevel function.
 * - GenerateChallengeLevelOutput - The return type for the generateChallengeLevel function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateChallengeLevelInputSchema = z.object({
  levelNumber: z.number().int().min(1).describe('The current level number to influence difficulty scaling.'),
  difficulty: z.enum(['easy', 'medium', 'hard', 'extreme']).default('medium').describe('The desired difficulty for the generated level.'),
  gridWidth: z.number().int().min(5).max(15).default(10).describe('The width of the bubble grid.'),
  gridHeight: z.number().int().min(5).max(20).default(15).describe('The height of the bubble grid.'),
  availableBubbleColors: z.array(z.string()).min(3).max(6).describe('An array of available bubble colors (e.g., ["red", "blue", "green"]).'),
  specialBubbleTypesAllowed: z.boolean().default(true).describe('Whether special bubbles like bombs or fireballs are allowed.'),
  maxSpecialBubbles: z.number().int().min(0).max(5).default(2).describe('Maximum number of special bubbles to place if allowed.'),
});
export type GenerateChallengeLevelInput = z.infer<typeof GenerateChallengeLevelInputSchema>;

const GenerateChallengeLevelOutputSchema = z.object({
  levelDescription: z.string().describe('A creative description of the generated level and its challenge.'),
  difficultyRating: z.enum(['easy', 'medium', 'hard', 'extreme']).describe('The LLM\'s rating of the generated level\'s difficulty.'),
  bubbleGrid: z.array(z.array(z.string().describe('A bubble color (e.g., "red") or a special bubble type (e.g., "bomb", "fireball", "rock").'))).describe('A 2D array representing the bubble grid configuration.'),
  recommendedTargetScore: z.number().int().min(100).describe('A recommended score for the player to aim for in this level.'),
});
export type GenerateChallengeLevelOutput = z.infer<typeof GenerateChallengeLevelOutputSchema>;

export async function generateChallengeLevel(input: GenerateChallengeLevelInput): Promise<GenerateChallengeLevelOutput> {
  return generateChallengeLevelFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateChallengeLevelPrompt',
  input: {schema: GenerateChallengeLevelInputSchema},
  output: {schema: GenerateChallengeLevelOutputSchema},
  prompt: `You are an expert game level designer for a bubble popping game called PopQuest.\nYour task is to create a challenging and fun bubble level configuration based on the provided parameters.\n\nThe game involves players aiming, shooting, and matching three or more bubbles of the same color to clear them.\nSpecial bubbles include:\n- "fireball": Pops a large area of bubbles.\n- "bomb": Explodes, clearing adjacent bubbles.\n- "rock": An indestructible obstacle bubble that cannot be popped by matching or regular shots, but can be cleared by bombs or fireballs.\n\nWhen generating the bubble grid:\n- Use only the provided 'availableBubbleColors' for regular bubbles.\n- If 'specialBubbleTypesAllowed' is true, strategically place 'fireball', 'bomb', or 'rock' bubbles, up to 'maxSpecialBubbles'.\n- Ensure the grid is 'gridWidth' wide and 'gridHeight' tall.\n- The top rows should have bubbles, while the bottom might be empty or have fewer bubbles to allow for shooting space.\n- The 'levelNumber' and 'difficulty' should influence the complexity and arrangement of bubbles. Higher level numbers and harder difficulties should result in more complex patterns, more obstacles, or less straightforward matches.\n- Ensure there are always solvable groups of bubbles. The level should be challenging but fair.\n- The 'bubbleGrid' should be a 2D array where each inner array represents a row, starting from the top.\n- The strings in the 'bubbleGrid' should be one of the 'availableBubbleColors' or "fireball", "bomb", "rock".\n\nInput Parameters:\nLevel Number: {{{levelNumber}}}\nDifficulty: {{{difficulty}}}\nGrid Width: {{{gridWidth}}}\nGrid Height: {{{gridHeight}}}\nAvailable Bubble Colors: {{{json availableBubbleColors}}}\nSpecial Bubble Types Allowed: {{{specialBubbleTypesAllowed}}}\nMaximum Special Bubbles: {{{maxSpecialBubbles}}}\n\nNow, generate the level configuration according to these rules.`,
});

const generateChallengeLevelFlow = ai.defineFlow(
  {
    name: 'generateChallengeLevelFlow',
    inputSchema: GenerateChallengeLevelInputSchema,
    outputSchema: GenerateChallengeLevelOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    return output!;
  }
);
