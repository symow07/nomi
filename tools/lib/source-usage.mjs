import { parse } from '@babel/parser';
import babel from '@babel/traverse';

const traverse = babel.default ?? babel;
const nameOf = n => n.name ?? n.value;

// Track bindings rather than spelling. A shadowed local, comment or string is not a reference.
export function sourceUsage(text, symbols = true) {
  const ast = parse(text, { sourceType: 'unambiguous', plugins: ['typescript'], createImportExpressions: true });
  const imports = new Map();
  const exports = [];
  function edge(source) {
    if (!imports.has(source)) imports.set(source, new Set());
    return imports.get(source);
  }
  for (const n of ast.program.body) {
    if (!n.source || !['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(n.type)) continue;
    const names = edge(n.source.value);
    for (const spec of n.specifiers ?? []) {
      if (spec.type === 'ImportSpecifier') names.add(nameOf(spec.imported));
      if (spec.type === 'ExportSpecifier') names.add(nameOf(spec.local));
    }
    if (n.type === 'ExportAllDeclaration') names.add('*');
  }
  if (!symbols && !text.includes('import')) return { imports, exports };
  function namespace(binding, names) {
    for (const ref of binding?.referencePaths ?? []) {
      const p = ref.parentPath.node;
      if (p.object === ref.node && (!p.computed || p.property.type === 'StringLiteral')) names.add(nameOf(p.property));
      else if (p.type === 'VariableDeclarator' && p.id.type === 'ObjectPattern') pattern(p.id, names);
      else names.add('*');
    }
  }
  function pattern(id, names) {
    for (const prop of id.properties) names.add(prop.key && !prop.computed ? nameOf(prop.key) : '*');
  }
  function dynamic(node, parent, scope) {
    if (node.type !== 'ImportExpression') return;
    const source = node.source;
    const spec = source.type === 'StringLiteral' ? source.value
      : source.type === 'TemplateLiteral' && !source.expressions.length ? source.quasis[0].value.cooked : null;
    if (spec == null) return;
    const names = edge(spec);
    if (!symbols) return;
    if (parent?.type === 'VariableDeclarator') {
      if (parent.id.type === 'ObjectPattern') pattern(parent.id, names);
      else namespace(scope.getBinding(parent.id.name), names);
    } else if (parent?.object && !parent.computed) names.add(nameOf(parent.property));
    else names.add('*');
  }
  if (!symbols) {
    traverse.cheap(ast, n => dynamic(n));
    return { imports, exports };
  }
  traverse(ast, {
    ImportExpression(path) {
      const parent = path.parentPath;
      dynamic(path.node, parent.isAwaitExpression() ? parent.parent : parent.node, path.scope);
    },
    ImportNamespaceSpecifier(path) {
      namespace(path.scope.getBinding(path.node.local.name), edge(path.parent.source.value));
    },
    Program(path) {
      function record(local, name, kind) {
        const binding = path.scope.getBinding(local);
        // Recursive calls alone do not make a function reachable.
        const used = binding?.referencePaths.some(r =>
          !r.isExportNamedDeclaration() && !r.isExportSpecifier() && !binding.path.isAncestor(r)) ?? false;
        exports.push({ name, kind, used });
      }
      for (const statement of path.get('body')) {
        const n = statement.node;
        if (n.type !== 'ExportNamedDeclaration' || n.exportKind === 'type') continue;
        const d = n.declaration;
        if (d?.type === 'VariableDeclaration') {
          for (const name of Object.keys(statement.get('declaration').getBindingIdentifiers())) {
            record(name, name, d.kind);
          }
        } else if (d?.id && ['FunctionDeclaration','ClassDeclaration','TSEnumDeclaration'].includes(d.type)) {
          record(d.id.name, d.id.name, d.type.replace('Declaration','').toLowerCase());
        }
        for (const spec of n.specifiers) if (spec.local && spec.exportKind !== 'type') {
          record(nameOf(spec.local), nameOf(spec.exported), 'export');
        }
      }
    },
  });
  return { imports, exports };
}
