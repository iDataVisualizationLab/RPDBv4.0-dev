export function findSectionByPath(items: any[], pathname: string): any | null {
  console.log("Finding section for path:", pathname);
  console.log("Menu items:", items);
  for (const item of items) {
    // Check children first — deepest match wins
    if (item.children?.length) {
      const found = findSectionByPath(item.children, pathname);
      if (found) return found;
    }

    if (pathname === item.path || pathname.startsWith(item.path + '/')) {
      return item;
    }
  }
  return null;
}