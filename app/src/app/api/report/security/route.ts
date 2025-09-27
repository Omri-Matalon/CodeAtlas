import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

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

    const dataDir = process.env.DATA_DIR || '../data';
    const resultsPath = join(dataDir, 'runs', `${runId}.json`);
    
    if (!existsSync(resultsPath)) {
      return NextResponse.json(
        { error: 'Analysis results not found' },
        { status: 404 }
      );
    }

    const result = JSON.parse(readFileSync(resultsPath, 'utf-8'));
    
    if (!result.security) {
      return NextResponse.json(
        { error: 'Security report not available' },
        { status: 404 }
      );
    }

    return NextResponse.json(result.security);

  } catch (error) {
    console.error('Security report retrieval error:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve security report' },
      { status: 500 }
    );
  }
}
