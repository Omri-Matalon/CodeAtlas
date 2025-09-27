import { NextRequest, NextResponse } from 'next/server';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const runId = searchParams.get('runId');
    const filePath = searchParams.get('path');

    if (!runId || !filePath) {
      return NextResponse.json(
        { error: 'runId and path parameters are required' },
        { status: 400 }
      );
    }

    // Find the repository path for this run
    const dataDir = process.env.DATA_DIR || '../data';
    const workspaceDir = process.env.WORKSPACE_DIR || '../workspace';
    
    // Try to find the repository directory
    let repoPath: string | null = null;
    
    // Look for directories starting with the runId
    try {
      const workspaceContents = readFileSync(workspaceDir, 'utf-8');
      // This is a simplified approach - in production, you'd want to store the repo path
      // For now, we'll assume the repo is in a directory named with the runId
      repoPath = join(workspaceDir, runId);
    } catch {
      // Fallback: try to find any directory with the runId
      repoPath = join(workspaceDir, runId);
    }

    if (!repoPath || !existsSync(repoPath)) {
      return NextResponse.json(
        { error: 'Repository not found' },
        { status: 404 }
      );
    }

    const fullPath = join(repoPath, filePath);
    
    if (!existsSync(fullPath)) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      );
    }

    const content = readFileSync(fullPath, 'utf-8');
    const stats = require('fs').statSync(fullPath);
    
    return NextResponse.json({
      path: filePath,
      content,
      size: stats.size,
      modified: stats.mtime.toISOString(),
    });

  } catch (error) {
    console.error('File retrieval error:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve file' },
      { status: 500 }
    );
  }
}
