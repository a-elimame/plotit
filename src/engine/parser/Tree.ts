

export default class Tree {
  node: string;
  children: Tree[];
  constructor(node: string, children: Tree[]) {
    this.node = node;
    this.children = children;
  }
}
