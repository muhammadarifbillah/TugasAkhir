import { z } from "zod";

export const processSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  steps: z
    .array(
      z.object({
        name: z.string().min(1).max(160),
        actor: z.string().max(80).optional(),
      }),
    )
    .min(1)
    .max(40),
});
export type ProcessPlan = z.infer<typeof processSchema>;

const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// shortcut: one linear lane per process, no gateways or pools; add them when a
// process needs branching (the model cannot express it yet).
export function buildBpmnXml(processes: ProcessPlan[]): string {
  const defs = processes.map((p, pi) => {
    const id = `Process_${pi + 1}`;
    const nodes: string[] = [];
    const shapes: string[] = [];
    const edges: string[] = [];
    const x0 = 160;
    const y0 = 200;
    const gap = 140;
    let x = x0;

    const startId = `StartEvent_${pi + 1}`;
    nodes.push(`<bpmn:startEvent id="${startId}" name="${esc(p.name)}" />`);
    shapes.push(
      `<bpmndi:BPMNShape id="${startId}_di" bpmnElement="${startId}"><dc:Bounds x="${x}" y="${y0 + 20}" width="36" height="36" /></bpmndi:BPMNShape>`,
    );
    const ids = [startId];
    x += gap;

    p.steps.forEach((s, si) => {
      const tid = `Task_${pi + 1}_${si + 1}`;
      const label = s.actor ? `${s.actor}: ${s.name}` : s.name;
      nodes.push(`<bpmn:task id="${tid}" name="${esc(label)}" />`);
      shapes.push(
        `<bpmndi:BPMNShape id="${tid}_di" bpmnElement="${tid}"><dc:Bounds x="${x}" y="${y0}" width="100" height="80" /></bpmndi:BPMNShape>`,
      );
      ids.push(tid);
      x += gap;
    });

    const endId = `EndEvent_${pi + 1}`;
    nodes.push(`<bpmn:endEvent id="${endId}" />`);
    shapes.push(
      `<bpmndi:BPMNShape id="${endId}_di" bpmnElement="${endId}"><dc:Bounds x="${x}" y="${y0 + 20}" width="36" height="36" /></bpmndi:BPMNShape>`,
    );
    ids.push(endId);

    for (let i = 0; i < ids.length - 1; i++) {
      const fid = `Flow_${pi + 1}_${i + 1}`;
      const sx = x0 + i * gap + (i === 0 ? 36 : 100);
      const tx = x0 + (i + 1) * gap;
      nodes.push(`<bpmn:sequenceFlow id="${fid}" sourceRef="${ids[i]}" targetRef="${ids[i + 1]}" />`);
      edges.push(
        `<bpmndi:BPMNEdge id="${fid}_di" bpmnElement="${fid}"><di:waypoint x="${sx}" y="${y0 + 40}" /><di:waypoint x="${tx}" y="${y0 + 40}" /></bpmndi:BPMNEdge>`,
      );
    }

    return { id, name: p.name, nodes: nodes.join(""), shapes: shapes.join(""), edges: edges.join("") };
  });

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Definitions_1" targetNamespace="http://fuse.local/bpmn">`,
    ...defs.map(
      (d) =>
        `<bpmn:process id="${d.id}" name="${esc(d.name)}" isExecutable="false">${d.nodes}</bpmn:process>`,
    ),
    defs.length === 0
      ? ""
      : `<bpmndi:BPMNDiagram id="BPMNDiagram_1"><bpmndi:BPMNPlane bpmnElement="${defs[0].id}" id="BPMNPlane_1">${defs.map((d) => d.shapes + d.edges).join("")}</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>`,
    `</bpmn:definitions>`,
  ].join("");
}
