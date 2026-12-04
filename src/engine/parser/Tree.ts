

export default class Tree {
  node: string;
  children: string[];
  constructor(node: string, children: string[]) {
    this.node = node;
    this.children = children;
  }
}
