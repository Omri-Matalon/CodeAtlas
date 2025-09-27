'use client';

import { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import dagre from 'cytoscape-dagre';
import { GraphData, GraphNode, GraphEdge } from '@/types/graph';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MonacoEditor } from './MonacoEditor';

// Register dagre layout
cytoscape.use(dagre);

interface GraphVisualizationProps {
  data: GraphData;
  onNodeClick?: (node: GraphNode) => void;
  onEdgeClick?: (edge: GraphEdge) => void;
}

export function GraphVisualization({ data, onNodeClick, onEdgeClick }: GraphVisualizationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showSecurityOverlay, setShowSecurityOverlay] = useState(false);

  useEffect(() => {
    if (!containerRef.current || !data) return;

    // Initialize Cytoscape
    const cy = cytoscape({
      container: containerRef.current,
      elements: convertToCytoscapeElements(data),
      style: [
        {
          selector: 'node',
          style: {
            'background-color': '#666',
            'label': 'data(label)',
            'text-valign': 'center',
            'text-halign': 'center',
            'font-size': '12px',
            'color': '#fff',
            'width': '60px',
            'height': '60px',
            'border-width': 2,
            'border-color': '#fff',
          }
        },
        {
          selector: 'node[type="Repository"]',
          style: {
            'background-color': '#4CAF50',
            'width': '80px',
            'height': '80px',
            'font-size': '14px',
            'font-weight': 'bold',
          }
        },
        {
          selector: 'node[type="File"]',
          style: {
            'background-color': '#2196F3',
            'width': '50px',
            'height': '50px',
          }
        },
        {
          selector: 'node[type="Class"]',
          style: {
            'background-color': '#FF9800',
            'width': '45px',
            'height': '45px',
          }
        },
        {
          selector: 'node[type="Function"]',
          style: {
            'background-color': '#9C27B0',
            'width': '40px',
            'height': '40px',
          }
        },
        {
          selector: 'edge',
          style: {
            'width': 2,
            'line-color': '#ccc',
            'target-arrow-color': '#ccc',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
          }
        },
        {
          selector: 'edge[type="CIRCULAR"]',
          style: {
            'line-color': '#f44336',
            'target-arrow-color': '#f44336',
            'width': 3,
          }
        },
        {
          selector: 'edge[type="CONFLICTS_WITH"]',
          style: {
            'line-color': '#ff5722',
            'target-arrow-color': '#ff5722',
            'width': 3,
            'line-style': 'dashed',
          }
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 4,
            'border-color': '#ffeb3b',
          }
        }
      ],
      layout: {
        name: 'dagre',
        rankDir: 'TB',
        spacingFactor: 1.5,
        nodeSep: 50,
        edgeSep: 20,
        rankSep: 100,
      },
      minZoom: 0.1,
      maxZoom: 3,
    });

    cyRef.current = cy;

    // Add event listeners
    cy.on('tap', 'node', (event) => {
      const node = event.target;
      const nodeData = node.data() as GraphNode;
      setSelectedNode(nodeData);
      onNodeClick?.(nodeData);
    });

    cy.on('tap', 'edge', (event) => {
      const edge = event.target;
      const edgeData = edge.data() as GraphEdge;
      onEdgeClick?.(edgeData);
    });

    // Add hover effects
    cy.on('mouseover', 'node', (event) => {
      const node = event.target;
      node.style('border-width', 3);
      node.style('border-color', '#ffeb3b');
    });

    cy.on('mouseout', 'node', (event) => {
      const node = event.target;
      if (!node.selected()) {
        node.style('border-width', 2);
        node.style('border-color', '#fff');
      }
    });

    return () => {
      cy.destroy();
    };
  }, [data, onNodeClick, onEdgeClick]);

  // Filter nodes based on search term
  useEffect(() => {
    if (!cyRef.current) return;

    if (searchTerm) {
      cyRef.current.elements().style('opacity', 0.3);
      cyRef.current.elements(`[label*="${searchTerm}" i]`).style('opacity', 1);
    } else {
      cyRef.current.elements().style('opacity', 1);
    }
  }, [searchTerm]);

  const convertToCytoscapeElements = (graphData: GraphData) => {
    const elements: any[] = [];
    const nodeIds = new Set(graphData.nodes.map(node => node.id));

    // Add nodes
    for (const node of graphData.nodes) {
      elements.push({
        data: {
          id: node.id,
          label: node.label,
          type: node.type,
          ...node.data,
        },
        position: node.position,
      });
    }

    // Add edges - only if both source and target nodes exist
    for (const edge of graphData.edges) {
      // Check if both source and target nodes exist
      if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) {
        elements.push({
          data: {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            type: edge.type,
            ...edge.data,
          },
        });
      } else {
        // Log missing nodes for debugging
        if (!nodeIds.has(edge.source)) {
          console.warn(`Edge source node not found: ${edge.source}`);
        }
        if (!nodeIds.has(edge.target)) {
          console.warn(`Edge target node not found: ${edge.target}`);
        }
      }
    }

    return elements;
  };

  const handleFit = () => {
    cyRef.current?.fit();
  };

  const handleCenter = () => {
    cyRef.current?.center();
  };

  const handleZoomIn = () => {
    cyRef.current?.zoom(cyRef.current.zoom() * 1.2);
  };

  const handleZoomOut = () => {
    cyRef.current?.zoom(cyRef.current.zoom() * 0.8);
  };

  return (
    <div className="flex h-full">
      {/* Main graph area */}
      <div className="flex-1 flex flex-col">
        {/* Controls */}
        <div className="p-4 border-b bg-gray-50">
          <div className="flex items-center gap-4">
            <Input
              placeholder="Search nodes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="max-w-xs"
            />
            <Button
              variant={showSecurityOverlay ? "default" : "outline"}
              onClick={() => setShowSecurityOverlay(!showSecurityOverlay)}
            >
              Security Overlay
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleFit}>
                Fit
              </Button>
              <Button variant="outline" size="sm" onClick={handleCenter}>
                Center
              </Button>
              <Button variant="outline" size="sm" onClick={handleZoomIn}>
                Zoom In
              </Button>
              <Button variant="outline" size="sm" onClick={handleZoomOut}>
                Zoom Out
              </Button>
            </div>
          </div>
        </div>

        {/* Graph container */}
        <div className="flex-1 relative">
          <div
            ref={containerRef}
            className="w-full h-full"
            style={{ minHeight: '500px' }}
          />
        </div>
      </div>

      {/* Side panel */}
      {selectedNode && (
        <div className="w-96 border-l bg-white">
          <Tabs defaultValue="overview" className="h-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="code">Code</TabsTrigger>
              <TabsTrigger value="deps">Dependencies</TabsTrigger>
              <TabsTrigger value="security">Security</TabsTrigger>
            </TabsList>
            
            <TabsContent value="overview" className="p-4">
              <Card className="p-4">
                <h3 className="font-semibold text-lg mb-2">{selectedNode.label}</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium">Type:</span> {selectedNode.type}
                  </div>
                  {selectedNode.data.path && (
                    <div>
                      <span className="font-medium">Path:</span> {selectedNode.data.path}
                    </div>
                  )}
                  {selectedNode.data.loc && (
                    <div>
                      <span className="font-medium">Lines:</span> {selectedNode.data.loc}
                    </div>
                  )}
                  {selectedNode.data.modified && (
                    <div>
                      <span className="font-medium">Modified:</span>{' '}
                      {new Date(selectedNode.data.modified).toLocaleDateString()}
                    </div>
                  )}
                  {selectedNode.data.risk && (
                    <div>
                      <span className="font-medium">Risk:</span>{' '}
                      <span className={`px-2 py-1 rounded text-xs ${
                        selectedNode.data.risk === 'high' ? 'bg-red-100 text-red-800' :
                        selectedNode.data.risk === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {selectedNode.data.risk}
                      </span>
                    </div>
                  )}
                </div>
              </Card>
            </TabsContent>
            
            <TabsContent value="code" className="p-4">
              {selectedNode.data.path && (
                <MonacoEditor
                  filePath={selectedNode.data.path}
                  runId={data.metadata.runId}
                />
              )}
            </TabsContent>
            
            <TabsContent value="deps" className="p-4">
              <Card className="p-4">
                <h4 className="font-semibold mb-2">Dependencies</h4>
                {selectedNode.data.imports && selectedNode.data.imports.length > 0 ? (
                  <ul className="space-y-1">
                    {selectedNode.data.imports.map((imp, index) => (
                      <li key={index} className="text-sm text-blue-600">
                        {imp}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-500">No dependencies found</p>
                )}
              </Card>
            </TabsContent>
            
            <TabsContent value="security" className="p-4">
              <Card className="p-4">
                <h4 className="font-semibold mb-2">Security</h4>
                <p className="text-sm text-gray-500">
                  Security analysis results will appear here
                </p>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
