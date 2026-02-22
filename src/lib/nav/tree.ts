export function buildTree(flat: any[]) {
  const map = new Map();
  const roots: any[] = [];

  flat.forEach((item) => {
    map.set(item.intId, { ...item, children: [], path: item.strPath });
  });

  flat.forEach((item) => {
    const node = map.get(item.intId);
    if (item.intParentId && map.has(item.intParentId)) {
      map.get(item.intParentId).children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}
