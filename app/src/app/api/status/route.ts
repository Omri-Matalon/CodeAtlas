import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

// Store running analyses in memory (in production, use Redis or database)
// This should match the same Map used in the ingest route
declare global {
  var runningAnalyses: Map<string, any> | undefined;
}

const runningAnalyses = globalThis.runningAnalyses || new Map<string, any>();
globalThis.runningAnalyses = runningAnalyses;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const runId = searchParams.get('runId');

    if (!runId) {
      return NextResponse.json(
        { error: 'runId parameter is required' },
        { status: 400 }
      );
    }

    // Check if analysis is still running
    const orchestrator = runningAnalyses.get(runId);
    if (orchestrator) {
      return NextResponse.json(orchestrator.getStatus());
    }

    // Check if results exist
    const dataDir = process.env.DATA_DIR || '../data';
    const resultsPath = join(dataDir, 'runs', `${runId}.json`);
    
    if (existsSync(resultsPath)) {
      const result = JSON.parse(readFileSync(resultsPath, 'utf-8'));
      return NextResponse.json({
        runId,
        status: 'completed',
        progress: 100,
        graph: result.graph,
        security: result.security,
        conflicts: result.conflicts,
      });
    }

    return NextResponse.json(
      { error: 'Analysis not found' },
      { status: 404 }
    );

  } catch (error) {
    console.error('Status check error:', error);
    return NextResponse.json(
      { error: 'Failed to check status' },
      { status: 500 }
    );
  }
}
