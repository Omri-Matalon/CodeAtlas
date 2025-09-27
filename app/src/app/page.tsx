'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GraphVisualization } from '@/components/GraphVisualization';
import { GraphData } from '@/types/graph';

export default function HomePage() {
  const [repoUrl, setRepoUrl] = useState('');
  const [localPath, setLocalPath] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [runId, setRunId] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'completed' | 'error'>('idle');
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!repoUrl && !localPath) {
      setError('Please provide either a repository URL or local path');
      return;
    }

    setStatus('loading');
    setError(null);
    setProgress(0);

    try {
      const response = await fetch('/api/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repoUrl: repoUrl || undefined,
          localPath: localPath || undefined,
          githubToken: githubToken || undefined,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to start analysis: ${response.statusText}`);
      }

      const data = await response.json();
      setRunId(data.runId);

      // Poll for status updates
      const pollStatus = async () => {
        try {
          const statusResponse = await fetch(`/api/status?runId=${data.runId}`);
          const statusData = await statusResponse.json();

          setProgress(statusData.progress || 0);

          if (statusData.status === 'completed') {
            setStatus('completed');
            setGraphData(statusData.graph);
          } else if (statusData.status === 'failed') {
            setStatus('error');
            setError(statusData.error || 'Analysis failed');
          } else if (statusData.status === 'running' || statusData.status === 'pending') {
            // Continue polling
            setTimeout(pollStatus, 2000);
          }
        } catch (err) {
          setStatus('error');
          setError(err instanceof Error ? err.message : 'Failed to check status');
        }
      };

      // Start polling after a short delay
      setTimeout(pollStatus, 1000);
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Failed to start analysis');
    }
  };

  const handleDemoMode = () => {
    // Load demo data
    setStatus('loading');
    setProgress(50);
    
    setTimeout(() => {
      // Create demo graph data
      const demoData: GraphData = {
        nodes: [
          {
            id: 'repo:root',
            type: 'Repository',
            label: 'Demo Project',
            data: { path: '.', totalFiles: 5, totalLines: 150 },
          },
          {
            id: 'file:src/index.js',
            type: 'File',
            label: 'index.js',
            data: { path: 'src/index.js', loc: 50, modified: new Date().toISOString() },
          },
          {
            id: 'file:src/utils.js',
            type: 'File',
            label: 'utils.js',
            data: { path: 'src/utils.js', loc: 30, modified: new Date().toISOString() },
          },
          {
            id: 'function:src/index.js:main',
            type: 'Function',
            label: 'main',
            data: { path: 'src/index.js', loc: 10 },
          },
          {
            id: 'function:src/utils.js:helper',
            type: 'Function',
            label: 'helper',
            data: { path: 'src/utils.js', loc: 8 },
          },
        ],
        edges: [
          {
            id: 'import:src/index.js:src/utils.js',
            source: 'file:src/index.js',
            target: 'file:src/utils.js',
            type: 'IMPORTS',
            data: { weight: 1 },
          },
          {
            id: 'defines:src/index.js:main',
            source: 'file:src/index.js',
            target: 'function:src/index.js:main',
            type: 'DEFINES',
            data: {},
          },
          {
            id: 'defines:src/utils.js:helper',
            source: 'file:src/utils.js',
            target: 'function:src/utils.js:helper',
            type: 'DEFINES',
            data: {},
          },
        ],
        metadata: {
          totalFiles: 5,
          totalLines: 150,
          languages: ['JavaScript'],
          createdAt: new Date().toISOString(),
          runId: 'demo-run',
        },
      };
      
      setGraphData(demoData);
      setStatus('completed');
      setProgress(100);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">CodeAtlas</h1>
          <p className="text-xl text-gray-600">
            Dynamic codebase mapping and security analysis
          </p>
        </div>

        {status === 'idle' && (
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardHeader>
                <CardTitle>Analyze Repository</CardTitle>
                <CardDescription>
                  Enter a GitHub repository URL or local path to analyze your codebase
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="github" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="github">GitHub Repository</TabsTrigger>
                    <TabsTrigger value="local">Local Path</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="github">
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        <label htmlFor="repoUrl" className="block text-sm font-medium mb-2">
                          Repository URL
                        </label>
                        <Input
                          id="repoUrl"
                          type="url"
                          placeholder="https://github.com/username/repository"
                          value={repoUrl}
                          onChange={(e) => setRepoUrl(e.target.value)}
                        />
                      </div>
                      <div>
                        <label htmlFor="githubToken" className="block text-sm font-medium mb-2">
                          GitHub Token (optional)
                        </label>
                        <Input
                          id="githubToken"
                          type="password"
                          placeholder="ghp_..."
                          value={githubToken}
                          onChange={(e) => setGithubToken(e.target.value)}
                        />
                      </div>
                      <Button type="submit" className="w-full">
                        Analyze Repository
                      </Button>
                    </form>
                  </TabsContent>
                  
                  <TabsContent value="local">
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        <label htmlFor="localPath" className="block text-sm font-medium mb-2">
                          Local Path
                        </label>
                        <Input
                          id="localPath"
                          type="text"
                          placeholder="/path/to/your/project"
                          value={localPath}
                          onChange={(e) => setLocalPath(e.target.value)}
                        />
                      </div>
                      <Button type="submit" className="w-full">
                        Analyze Local Project
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
                
                <div className="mt-6 pt-6 border-t">
                  <Button 
                    variant="outline" 
                    onClick={handleDemoMode}
                    className="w-full"
                  >
                    Try Demo Mode
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {status === 'loading' && (
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="text-lg font-medium mb-2">Analyzing Repository...</div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="text-sm text-gray-600">{progress}% complete</div>
                  {runId && (
                    <div className="text-xs text-gray-500 mt-2">Run ID: {runId}</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {status === 'error' && (
          <div className="max-w-2xl mx-auto">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-red-600">
                  <div className="text-lg font-medium mb-2">Analysis Failed</div>
                  <div className="text-sm">{error}</div>
                  <Button 
                    onClick={() => setStatus('idle')} 
                    className="mt-4"
                    variant="outline"
                  >
                    Try Again
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {status === 'completed' && graphData && (
          <div className="h-screen">
            <div className="mb-4 flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold">Analysis Complete</h2>
                <p className="text-gray-600">
                  {graphData.metadata.totalFiles} files, {graphData.metadata.totalLines} lines of code
                </p>
              </div>
              <Button 
                onClick={() => setStatus('idle')} 
                variant="outline"
              >
                New Analysis
              </Button>
            </div>
            <div className="h-[calc(100vh-200px)] border rounded-lg overflow-hidden">
              <GraphVisualization data={graphData} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}