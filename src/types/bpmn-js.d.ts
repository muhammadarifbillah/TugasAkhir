declare module "bpmn-js/lib/NavigatedViewer" {
  export default class NavigatedViewer {
    constructor(options: { container: HTMLElement });
    importXML(xml: string): Promise<unknown>;
    get(name: "canvas"): { zoom(level: "fit-viewport", center?: "auto"): number };
    destroy(): void;
  }
}
