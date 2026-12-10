import { test } from "vitest";
import assert from "node:assert/strict";

import { buildBpmnXml } from "./bpmn";

const processes = [
  {
    name: "Checkout",
    description: "Buyer pays",
    steps: [
      { name: "Pilih produk", actor: "Pembeli" },
      { name: "Bayar", actor: "Pembeli" },
      { name: "Kirim", actor: "Admin" },
    ],
  },
];

test("builds one BPMN process with start, tasks and end", () => {
  const xml = buildBpmnXml(processes);
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<bpmn:process id="Process_1" name="Checkout"/);
  assert.match(xml, /<bpmn:startEvent id="StartEvent_1"/);
  assert.equal((xml.match(/<bpmn:task /g) ?? []).length, 3);
  assert.match(xml, /<bpmn:endEvent id="EndEvent_1"/);
  assert.match(xml, /<bpmndi:BPMNPlane bpmnElement="Process_1"/);
});

test("escapes XML and stays deterministic", () => {
  const a = buildBpmnXml([{ name: "A & B", steps: [{ name: "<x>" }] }]);
  assert.match(a, /A &amp; B/);
  assert.match(a, /&lt;x&gt;/);
  assert.equal(a, buildBpmnXml([{ name: "A & B", steps: [{ name: "<x>" }] }]));
});

test("empty input produces an empty diagram, not invalid XML", () => {
  const xml = buildBpmnXml([]);
  assert.match(xml, /<bpmn:definitions/);
  assert.doesNotMatch(xml, /<bpmn:process/);
});
