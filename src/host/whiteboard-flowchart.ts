import dagre, { type GraphEdge, type Node } from '@dagrejs/dagre';
import { z } from 'zod';

const nodeId = z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/, 'Use a short ID with letters, digits, underscores, or hyphens.');
export const WhiteboardFlowchartSchema = z.object({
  nodes: z.array(z.object({
    id: nodeId,
    text: z.string().trim().min(1).max(80),
    shape: z.enum(['rectangle', 'diamond', 'ellipse']).optional(),
  }).strict()).min(1).max(40),
  edges: z.array(z.object({
    from: nodeId,
    to: nodeId,
    label: z.string().trim().min(1).max(32).optional(),
  }).strict()).max(80),
}).strict();

// shortcut: estimate label widths on the host until layout needs pixel-accurate font metrics.
function labelWidth(text: string) {
  return Math.max(...text.split('\n').map((line) => line.length * 10 + line.replace(/[\x00-\x7F]/g, '').length * 8));
}

export function layoutWhiteboardFlowchart({ nodes, edges }: z.infer<typeof WhiteboardFlowchartSchema>) {
  const graph = new dagre.graphlib.Graph<unknown, Partial<Node>, Partial<GraphEdge>>({ multigraph: true });
  graph.setGraph({ rankdir: 'TB', ranksep: 88, nodesep: 64, edgesep: 36 });
  for (const { id, text, shape } of nodes) {
    const key = `node-${id}`;
    if (graph.hasNode(key)) throw new Error(`Duplicate flowchart node ID: "${id}".`);
    const padding = shape === 'diamond' ? 2 : shape === 'ellipse' ? Math.SQRT2 : 1;
    graph.setNode(key, {
      width: Math.max(148, (labelWidth(text) + 24) * padding),
      height: Math.max(58, (text.split('\n').length * 22 + 16) * padding),
    });
  }
  for (const [index, { from, to, label }] of edges.entries()) {
    const start = `node-${from}`;
    const end = `node-${to}`;
    if (!graph.hasNode(start) || !graph.hasNode(end)) {
      throw new Error(`Flowchart edge "${from}" → "${to}" must connect IDs listed in nodes.`);
    }
    graph.setEdge(start, end, label ? { width: labelWidth(label) + 20, height: 32, labelpos: 'c' } : {}, String(index));
  }
  dagre.layout(graph);

  const shapes = nodes.map(({ id, text, shape = 'rectangle' }) => {
    const key = `node-${id}`;
    const { x, y, width, height } = graph.node(key) as Node;
    return {
      id: key, type: shape, x: x - width / 2, y: y - height / 2, width, height,
      label: { id: `label-${key}`, text, fontSize: 16, fontFamily: 2 },
    };
  });
  const arrows = edges.map(({ from, to, label }, index) => {
    const id = `edge-${index + 1}`;
    const start = { id: `node-${from}` };
    const end = { id: `node-${to}` };
    const { points } = graph.edge(start.id, end.id, String(index)) as GraphEdge;
    const { x, y } = points[0]!;
    return {
      id, type: 'arrow', x, y, start, end,
      points: points.map((point) => [point.x - x, point.y - y]),
      ...(label ? { label: { id: `label-${id}`, text: label, fontSize: 14, fontFamily: 2 } } : {}),
    };
  });
  return { type: 'excalidraw', version: 2, elements: [...shapes, ...arrows] };
}
