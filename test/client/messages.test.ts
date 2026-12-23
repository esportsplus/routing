import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';


// Each is a line of its own below the imports, so an error's line number tells which case it belongs to
const CASES: [code: string, message: string | null][] = [
    [`.get({ path: '/a', responder }).get({ path: '/a', responder })`, `path '/a' is already registered for GET`],
    [`.on(['PUT'], { path: '/a/:x', responder }).put({ path: '/a/:y', responder })`, `path '/a/:y' is already registered for PUT`],
    [`.get({ path: '/a/:x', responder }).get({ path: '/a/:y/b', responder })`, `parameter name at path '/a/:y/b' conflicts with an existing route for GET`],
    [`.get({ path: '/a', responder }).on(['POST', 'GET'], { path: '/a', responder })`, `path '/a' is already registered for GET`],
    [`.put({ path: '/a/:x', responder }).on(['GET', 'PUT'], { path: '/a/:y/b', responder })`, `parameter name at path '/a/:y/b' conflicts with an existing route for PUT`],
    [`.get({ name: 'n', path: '/a', responder }).on(['POST', 'PUT'], { name: 'n', path: '/b', responder })`, `route name 'n' is already in use`],
    [`.get({ path: '/a', responder }).on(['POST', 'PUT'], { path: '/a', responder })`, null],
    [`.get({ name: 'n', path: '/a', responder }).get({ name: 'n', path: '/b', responder })`, `route name 'n' is already in use`],
    [`.get({ path: 'a', responder })`, `path 'a' must start with '/'`],
    [`.get({ path: '/a/:', responder })`, 'parameter name must not be empty'],
    [`.get({ path: '/a?:x', responder })`, `optional parameter must be its own segment ('/users/?:id')`],
    [`.get({ path: '/a*:x', responder })`, `wildcard parameter must be its own segment ('/files/*:path')`],
    [`.get({ path: '/*:x/a', responder })`, 'wildcard parameter must be the last segment'],
    [`.get({ path: '/?:a', responder }).get({ path: '/', responder })`, `path '/' is already registered for GET`],
    [`.group({ path: 'api' }).routes((r) => r.get({ path: '/a', responder }).get({ path: '/b', responder }))`, `path 'api' must start with '/'`],
    [`.group({ path: '/api' }).routes((r) => r.get({ path: '/a', responder }).get({ path: '/a', responder }))`, `path '/api/a' is already registered for GET`],
    [`.get({ path: '/?:a', responder }).post({ path: '/?:b', responder })`, null],
    [`.group({ path: wide }).routes((r) => r.get({ path: '/a', responder }).get({ path: '/b', responder }))`, null]
];


let directory: string,
    errors: string[] = [];


beforeAll(() => {
    let root = resolve(import.meta.dirname, '../..');

    // Inside the package, which 'rootDir' has to contain
    directory = mkdtempSync(join(root, 'node_modules/.messages-'));

    writeFileSync(join(directory, 'cases.ts'), [
        `import { Router } from '../../src/client/router/index'; let responder = () => 'x'; declare let wide: string;`,
        ...CASES.map(([code]) => `new Router<string>()${code};`)
    ].join('\n'));
    writeFileSync(join(directory, 'tsconfig.json'), JSON.stringify({
        compilerOptions: { noEmit: true, rootDir: root, types: [] },
        extends: join(root, 'node_modules/@esportsplus/typescript/tsconfig.package.dev.json'),
        files: ['cases.ts'],
        include: []
    }));

    let { stdout } = spawnSync(
            process.execPath,
            [join(root, 'node_modules/@esportsplus/typescript/bin/tsc'), '-p', directory, '--pretty', 'false'],
            // The compiler does nothing when it finds itself imported by vitest
            { cwd: root, encoding: 'utf8', env: { ...process.env, VITEST: undefined } }
        );

    // An error starts with its position, and the lines that explain it are indented
    for (let line of stdout.split(/\r?\n/)) {
        let position = line.match(/cases\.ts\((\d+),\d+\): error/);

        if (position) {
            errors.push(`${position[1]}: ${line}`);
        }
        else if (line.startsWith(' ') && errors.length) {
            errors[errors.length - 1] += '\n' + line;
        }
    }
}, 60_000);

afterAll(() => {
    rmSync(directory, { force: true, recursive: true });
});


describe('compiler errors', () => {
    it.each(CASES.map(([code, message], i) => ({ code, line: i + 2, message })))('$code', ({ line, message }) => {
        let reported = errors.filter((error) => error.startsWith(`${line}: `));

        if (message === null) {
            expect(reported).toEqual([]);
            return;
        }

        expect(reported.length).toBe(1);
        expect(reported[0]).toContain(`@esportsplus/routing: ${message}`);
        expect(reported[0]).not.toContain(`'undefined'`);
    });

    it('reports nothing else', () => {
        expect(errors.length).toBe(CASES.filter(([, message]) => message !== null).length);
    });
});
