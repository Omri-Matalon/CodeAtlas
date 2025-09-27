import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import { AnalysisOrchestrator } from '@/lib/analysis/orchestrator';
import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';

const execAsync = promisify(exec);

// Store running analyses in memory (in production, use Redis or database)
declare global {
  var runningAnalyses: Map<string, AnalysisOrchestrator> | undefined;
}

const runningAnalyses = globalThis.runningAnalyses || new Map<string, AnalysisOrchestrator>();
globalThis.runningAnalyses = runningAnalyses;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { repoUrl, githubToken, localPath } = body;

    if (!repoUrl && !localPath) {
      return NextResponse.json(
        { error: 'Either repoUrl or localPath is required' },
        { status: 400 }
      );
    }

    const runId = uuidv4();
    const workspaceDir = process.env.WORKSPACE_DIR || '../workspace';
    const dataDir = process.env.DATA_DIR || '../data';
    
    // Ensure directories exist
    if (!existsSync(workspaceDir)) {
      mkdirSync(workspaceDir, { recursive: true });
    }
    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, { recursive: true });
    }
    if (!existsSync(join(dataDir, 'runs'))) {
      mkdirSync(join(dataDir, 'runs'), { recursive: true });
    }

    let repoPath: string;

    if (localPath) {
      // Use local path directly
      repoPath = localPath;
    } else if (repoUrl) {
      // Clone repository
      const repoName = repoUrl.split('/').pop()?.replace('.git', '') || 'repo';
      repoPath = join(workspaceDir, `${runId}-${repoName}`);
      
      console.log(`Cloning repository ${repoUrl} to ${repoPath}`);
      
      const cloneCommand = githubToken 
        ? `git clone https://${githubToken}@${repoUrl.replace('https://', '')} ${repoPath}`
        : `git clone ${repoUrl} ${repoPath}`;
      
      await execAsync(cloneCommand, { timeout: 60000 });
    } else {
      return NextResponse.json(
        { error: 'Invalid input' },
        { status: 400 }
      );
    }

    // Start analysis
    const orchestrator = new AnalysisOrchestrator(runId, repoPath);
    runningAnalyses.set(runId, orchestrator);

    // Run analysis in background
    orchestrator.analyze().then(async (result) => {
      // Save results to file
      const resultsPath = join(dataDir, 'runs', `${runId}.json`);
      writeFileSync(resultsPath, JSON.stringify(result, null, 2));
      
      // Clean up running analysis
      runningAnalyses.delete(runId);
    }).catch((error) => {
      console.error(`Analysis failed for run ${runId}:`, error);
      runningAnalyses.delete(runId);
    });

    return NextResponse.json({
      runId,
      status: 'started',
      message: 'Analysis started successfully',
    });

  } catch (error) {
    console.error('Ingest error:', error);
    return NextResponse.json(
      { error: 'Failed to start analysis' },
      { status: 500 }
    );
  }
}
