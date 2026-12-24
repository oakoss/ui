import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export function defaultsOf(
  file: ts.SourceFile,
  member: ts.PropertySignature,
): ts.ObjectLiteralExpression {
  const { type } = member;
  const isDefault = (declaration: ts.VariableDeclaration) =>
    type !== undefined && ts.isTypeQueryNode(type)
      ? declaration.name.getText() === type.exprName.getText()
      : declaration.type?.getText() === type?.getText();
  const [found, another] = file.statements
    .filter((statement) => ts.isVariableStatement(statement))
    .flatMap(({ declarationList }) => [...declarationList.declarations])
    .filter((declaration) => isDefault(declaration));
  if (another) throw new Error('two constants could be its defaults');
  if (!found?.initializer || !ts.isObjectLiteralExpression(found.initializer)) {
    throw new Error('no object holds its defaults');
  }
  return found.initializer;
}

// The function a default is, or names from its file or one it imports.
export function functionOf(
  file: ts.SourceFile,
  value: ts.Expression,
): ts.SignatureDeclaration | undefined {
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return value;
  if (!ts.isIdentifier(value)) return undefined;
  const { text } = value;
  const found =
    declaredIn(file, text) ?? declaredIn(importedFrom(file, text), text);
  if (!found) throw new Error(`no function ${text}`);
  return found;
}

export function groupMembers(file: ts.SourceFile): ts.PropertySignature[] {
  return file.statements
    .filter((statement) => ts.isModuleDeclaration(statement))
    .flatMap(({ body }) =>
      body && ts.isModuleBlock(body) ? [...body.statements] : [],
    )
    .filter((statement) => ts.isInterfaceDeclaration(statement))
    .flatMap(({ members }) => [...members])
    .filter((member) => ts.isPropertySignature(member));
}

export function paramsOf(
  signature: ts.SignatureDeclaration | undefined,
): string[] {
  return (
    signature?.parameters.map(({ name }) => {
      if (!ts.isIdentifier(name)) throw new Error('destructures a parameter');
      return name.text;
    }) ?? []
  );
}

export function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    readFileSync(file, 'utf-8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
}

// What the type an optional group names holds.
export function typeMembers(
  file: ts.SourceFile,
  { type }: ts.PropertySignature,
): ts.PropertySignature[] {
  const declared = file.statements
    .filter((statement) => ts.isTypeAliasDeclaration(statement))
    .find((alias) => alias.name.text === type?.getText())?.type;
  if (!declared || !ts.isTypeLiteralNode(declared)) {
    throw new Error('no type lists its strings');
  }
  return declared.members.filter((member) => ts.isPropertySignature(member));
}

function declaredIn(
  file: ts.SourceFile | undefined,
  name: string,
): ts.FunctionDeclaration | undefined {
  return file?.statements
    .filter((statement) => ts.isFunctionDeclaration(statement))
    .find((statement) => statement.name?.text === name);
}

function importedFrom(
  file: ts.SourceFile,
  name: string,
): ts.SourceFile | undefined {
  const from = file.statements
    .filter((statement) => ts.isImportDeclaration(statement))
    .find(({ importClause }) => {
      const bindings = importClause?.namedBindings;
      return (
        bindings !== undefined &&
        ts.isNamedImports(bindings) &&
        bindings.elements.some((element) => element.name.text === name)
      );
    })?.moduleSpecifier;
  if (!from || !ts.isStringLiteral(from)) return undefined;
  return parse(path.join(path.dirname(file.fileName), `${from.text}.ts`));
}
