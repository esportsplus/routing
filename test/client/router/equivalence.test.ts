import { describe, expect, it } from 'vitest';
import { Router } from '../../../src/client/router/index';
import { Node } from '../../../src/client/router/node';


type Input = Record<string, unknown> | unknown[] | undefined;
type Loose = { uri: (name: string, input?: Input) => string };
type MockRoute = { handler: () => string; name: string; path: null; subdomain: null };


const PARAMETER_VALUES = ['', 0, -0, 1, 'a/b', 'v', [], [1, 2], [null, 3], null, undefined];

const PATHS = [
    '', '/', '//', '///', '/a', '/a/', '/a//', '/a/b', '/a/b/', '/a/b/c', '/a/b/c/d', '/a//b', '//a', 'a', 'a/b', 'a/b/c',
    '/files', '/files/', '/files//', '/files/x', '/files/x/', '/files/x//y', '/files/x/y/z', '/users', '/users/1', '/users/1/',
    '/users//edit', '/users/1/edit', '/users/1/edit/', '/users/1/nope', '/users/1/nope/deeper', '/users/__proto__/edit', '/x/y/z'
];

const ROUTES = [
    '/*:rest', '/:first', '/a/:x', '/a/:x/c', '/a/b/:y/d', '/a/*:tail', '/files/*:path', '/users/:id', '/users/:id/edit',
    '/users/:id/*:more', '/proto/:__proto__', '/proto/*:__proto__', '/x/:constructor/z'
];

const URI_PATHS = [
    '/', '//', '/a', '/a/b/c', '/a//b', '/files/*:path', '/files/*', '/users/:id', '/users/:id/edit', '/users/:id/?:tab',
    '/users/?:id', '/?:id', '/?:id/?:tab', '/:id/:tab/end', '/a/?:id/b/:tab', '/a/*:path/ignored', '/:'
];


// Which route, if any, each registered path alone gives for the path, with its parameters
function candidates(routes: string[], path: string) {
    let matches = new Map<string, [string, string][]>(),
        segments = path.split('/').slice(path[0] === '/' ? 1 : 0),
        split = routes.map((route) => route.split('/').slice(1));

    for (let route of routes) {
        let names = route.split('/').slice(1).map((_, i, all) => {
                let prefix = shape(all.slice(0, i + 1).join('/'));

                // Routes share the names of the first one with the same beginning
                return split.find((other) => other.length > i && shape(other.slice(0, i + 1).join('/')) === prefix)![i];
            }),
            parameters: [string, string][] = [],
            wildcard = names.at(-1)![0] === '*';

        if (path === '' || (wildcard ? segments.length < names.length : segments.length !== names.length)) {
            continue;
        }

        let matched = names.every((name, i) => {
                if (name[0] === '*') {
                    parameters.push([name.slice(2), segments.slice(i).join('/')]);
                    return true;
                }

                if (name[0] === ':') {
                    parameters.push([name.slice(1), segments[i]]);
                    return segments[i] !== '';
                }

                return name === segments[i];
            });

        if (matched) {
            matches.set(route, parameters.filter(([name]) => name !== '__proto__'));
        }
    }

    return matches;
}

function check(routes: string[], path: string) {
    let root = new Node<string>();

    for (let value of routes) {
        root.add(value, route(value));
    }

    let actual = root.find(path),
        expected = candidates(routes, path),
        label = `${routes.join(' ')} ${path}`,
        name = actual.route?.name ?? undefined,
        previous = find(root, path).route;

    expect(name, label).toBe(rank(routes.filter((value) => expected.has(value))));

    // Only a path that a wildcard caught before can have another route now
    if (previous && previous !== actual.route) {
        expect(previous.name, label).toContain('*');
    }

    if (name === undefined) {
        expect(actual.parameters, label).toBeUndefined();
    }
    else {
        expect(Object.entries(actual.parameters ?? {}), label)
            .toEqual(Object.entries(Object.fromEntries(expected.get(name)!)));
        expect(actual.parameters === undefined, label).toBe(name.indexOf(':') === -1);
    }

    return name;
}

// The previous split-based lookup, without backtracking
function find(root: Node<string>, path: string) {
    let node: Node<string> | undefined = root,
        parameters: Record<string, string> | undefined,
        segments = path.split('/'),
        wildcard: Node<string> | undefined,
        wildcardStart = 0;

    for (let i = segments[0] === '' ? 1 : 0, n = segments.length; i < n; i++) {
        let segment = segments[i];

        if (node.wildcard) {
            wildcard = node.wildcard;
            wildcardStart = i;
        }

        let next: Node<string> | undefined = node.static?.get(segment);

        if (next) {
            node = next;
            continue;
        }

        if (!node.parameter || segment === '') {
            node = undefined;
            break;
        }

        node = node.parameter;
        (parameters ??= {})[node.name!] = segment;
    }

    if ((node === undefined || node.route === null) && wildcard) {
        node = wildcard;
        (parameters ??= {})[node.name!] = segments.slice(wildcardStart).join('/');
    }

    return { parameters, route: node?.route || undefined };
}

// The most specific route: from the left, a static segment before a parameter before a wildcard. The last of equal ones.
function rank(routes: string[]) {
    let best: string | undefined,
        order = '';

    for (let route of routes) {
        let key = route.split('/').slice(1).map((name) => name[0] === '*' ? 2 : name[0] === ':' ? 1 : 0).join('');

        if (best === undefined || key <= order) {
            best = route;
            order = key;
        }
    }

    return best;
}

function responder() {
    return 'x';
}

function route(name: string): MockRoute {
    return { handler: () => name, name, path: null, subdomain: null };
}

// Routes with the same shape share a node, which keeps the first parameter names and the last route
function shape(path: string) {
    return path.replace(/:[^/]*/g, ':');
}

// The previous array-and-join builder with encoded values, kept as the specification for Router.uri
function uri(path: string, input: Input = {}) {
    let array = Array.isArray(input),
        named = input as Record<string, unknown>,
        positional = input as unknown[],
        resolved: unknown[] = [],
        v = 0;

    for (let segment of path.split('/')) {
        if (segment[0] === ':') {
            resolved.push(encodeURIComponent([array ? positional[v++] : named[segment.slice(1)]].join()));
        }
        else if (segment[0] === '?') {
            let value = array ? positional[v++] : named[segment.slice(2)];

            if (value === undefined) {
                break;
            }

            resolved.push(encodeURIComponent((value as string | null) ?? ''));
        }
        else if (segment[0] === '*') {
            let value = array ? positional.slice(v) : named[segment.slice(2)];

            for (let part of Array.isArray(value) ? value : [value]) {
                resolved.push([part, ''].join('').split('/').map(encodeURIComponent).join('/'));
            }

            break;
        }
        else {
            resolved.push(segment);
        }
    }

    return resolved.join('/');
}


describe('Node.find()', () => {
    it('finds a route that fits, with its own parameters, for every pair of routes', () => {
        // Every pair of routes, so each wildcard, parameter and static fallback meets each other one
        for (let a of ROUTES) {
            for (let b of ROUTES) {
                for (let path of [...PATHS, '/proto/a', '/proto/a/b', '/x/y/z']) {
                    check([a, b], path);
                }
            }
        }
    });

    it('prefers static segments, then parameters, for every combination of branches', () => {
        let paths: string[] = [],
            routes: string[] = [];

        // Three segments, each static or a parameter
        for (let i = 0; i < 8; i++) {
            routes.push('/' + ['a', 'b', 'c'].map((name, j) => (i >> j) & 1 ? ':' + name : name).join('/'));
            paths.push('/' + ['a', 'b', 'c'].map((name, j) => (i >> j) & 1 ? 'x' : name).join('/'));
        }

        for (let mask = 1; mask < 256; mask++) {
            let table = routes.filter((_, i) => (mask >> i) & 1);

            for (let path of paths) {
                let best = [...candidates(table, path).keys()].sort((a, b) => {
                        let left = a.replace(/:./g, '~'),
                            right = b.replace(/:./g, '~');

                        return left < right ? -1 : 1;
                    })[0];

                expect(check(table, path), `${table.join(' ')} ${path}`).toBe(best);
            }
        }
    });

    it('finds the most specific route in random tables with many wildcards', () => {
        let found = { parameter: 0, static: 0, wildcard: 0 },
            seed = 7;

        function pick(values: string[]) {
            seed = (seed * 48271) % 2147483647;

            return values[seed % values.length];
        }

        for (let i = 0; i < 2000; i++) {
            let routes = Array.from({ length: 2 + (i % 9) }, () => {
                    let length = Number(pick(['1', '2', '3', '4'])),
                        path = '';

                    for (let j = 1; j < length; j++) {
                        path += '/' + pick(['a', 'b', ':x', ':y']);
                    }

                    return path + '/' + pick(['a', 'b', ':x', '*:x', '*:r', '*:s']);
                });

            for (let j = 0; j < 12; j++) {
                let name = check(routes, Array.from({ length: Number(pick(['1', '2', '3', '4', '5'])) }, () => '/' + pick(['a', 'a', 'b', 'c', ''])).join(''));

                if (name) {
                    found[name.includes('*') ? 'wildcard' : name.includes(':') ? 'parameter' : 'static']++;
                }
            }
        }

        // Otherwise the tables above test little
        expect(Math.min(...Object.values(found))).toBeGreaterThan(500);
    });

    it('drops the parameters of an abandoned branch when a wildcard takes over', () => {
        let root = new Node<string>();

        root.add('/a/*:rest', route('rest'));
        root.add('/a/:x/c', route('deep'));

        let result = root.find('/a/1/d');

        expect(result.route?.name).toBe('rest');
        expect(Object.entries(result.parameters!)).toEqual([['rest', '1/d']]);
    });

    it('restores a parameter that an abandoned branch overwrote', () => {
        let root = new Node<string>();

        root.add('/:id/*:rest', route('rest'));
        root.add('/:id/x/:id/y', route('deep'));

        expect(Object.entries(root.find('/1/x/2/z').parameters!)).toEqual([['id', '1'], ['rest', 'x/2/z']]);
    });

    it('returns no parameters on a miss', () => {
        let root = new Node<string>();

        root.add('/a/:x/c', route('deep'));

        expect(root.find('/a/1/d')).toEqual({ parameters: undefined, route: undefined });
        expect(root.find('/a/1/d').parameters).toBeUndefined();
        expect(root.find('/a/1').parameters).toBeUndefined();
    });

    it('returns from a static segment to the parameter beside it', () => {
        let root = new Node<string>();

        root.add('/u/all/:x/z', route('all'));
        root.add('/u/:id/edit', route('edit'));
        root.add('/u/:id', route('user'));

        for (let [path, name, parameters] of [
            ['/u/all/1/z', 'all', { x: '1' }],
            ['/u/all/edit', 'edit', { id: 'all' }],
            ['/u/all', 'user', { id: 'all' }],
            ['/u/all/1/y', undefined, undefined]
        ] as const) {
            expect(root.find(path).route?.name, path).toBe(name);
            expect(root.find(path).parameters, path).toEqual(parameters);
        }
    });

    it('leaves to a wildcard only what nothing more specific below its node fits', () => {
        let root = new Node<string>();

        root.add('/*:page', route('page'));
        root.add('/u/*:rest', route('rest'));
        root.add('/u/all/:x/z', route('all'));
        root.add('/u/:id/edit', route('edit'));

        for (let [path, name, parameters] of [
            ['/u/1/edit', 'edit', { id: '1' }],
            ['/u/all/edit', 'edit', { id: 'all' }],
            ['/u/all/1/z', 'all', { x: '1' }],
            ['/u/all/1/y', 'rest', { rest: 'all/1/y' }],
            ['/v/all/edit', 'page', { page: 'v/all/edit' }]
        ] as const) {
            expect(root.find(path).route?.name, path).toBe(name);
            expect(root.find(path).parameters, path).toEqual(parameters);
        }

        // Below the static segment, so it comes before the parameter beside that segment
        root.add('/u/all/*:deep', route('deep'));

        expect(root.find('/u/all/edit').route?.name).toBe('deep');
        expect(root.find('/u/all/edit').parameters).toEqual({ deep: 'edit' });
    });

    it.each([false, true])('visits each node at most once when every segment has two branches (wildcards: %s)', (wildcards) => {
        let depth = 12,
            root = new Node<string>(),
            visits = 0;

        class Counted extends Map<string, Node<string>> {
            override get(key: string) {
                visits++;

                return super.get(key);
            }
        }

        for (let i = 0; i < 2 ** depth; i++) {
            root.add('/' + Array.from({ length: depth }, (_, j) => (i >> j) & 1 ? ':p' : 'a').join('/') + '/end', route('end'));
        }

        // On the branch that is tried last, where they can't cut the search short
        for (let i = 0; wildcards && i <= depth; i++) {
            root.add('/:p'.repeat(i) + '/*:rest', route('rest' + i));
        }

        (function count(node: Node<string>) {
            if (node.static) {
                node.static = new Counted(node.static);
                node.static.forEach(count);
            }

            if (node.parameter) {
                count(node.parameter);
            }
        })(root);

        visits = 0;

        expect(root.find('/a'.repeat(depth) + '/miss').route?.name).toBe(wildcards ? 'rest' + depth : undefined);
        expect(visits).toBe(2 ** (depth + 1) - 1);
    });

    it('captures empty segments in a wildcard', () => {
        let root = new Node<string>();

        root.add('/files/*:path', route('files'));

        expect(root.find('/files/').parameters).toEqual({ path: '' });
        expect(root.find('/files/a//b/').parameters).toEqual({ path: 'a//b/' });
    });
});


describe('Router.uri()', () => {
    it('matches the join-based builder for named and positional input', () => {
        for (let path of URI_PATHS) {
            let router = new Router<string>();

            router.get({ name: 'route', path: path as string, responder });

            let build = (input?: Input) => (router as unknown as Loose).uri('route', input),
                normalized = router.routes['route'].path!;

            expect(build(), path).toBe(uri(normalized));

            for (let a of PARAMETER_VALUES) {
                expect(build([a]), path).toBe(uri(normalized, [a]));

                for (let b of PARAMETER_VALUES) {
                    let named = { '': b, id: a, path: b, tab: b };

                    expect(build(named), path).toBe(uri(normalized, named));
                    expect(build([a, b, 'c']), path).toBe(uri(normalized, [a, b, 'c']));
                }
            }
        }
    });

    it('throws for an unknown name and for a route without a path', () => {
        let router = new Router<string>();

        router.get({ name: 'pathless', responder });

        let { uri } = router as unknown as Loose;

        expect(() => uri.call(router, 'missing')).toThrow(TypeError);
        expect(() => uri.call(router, 'pathless')).toThrow(TypeError);
    });

    it('throws for a symbol instead of printing it', () => {
        let router = new Router<string>();

        router.get({ name: 'user', path: '/users/:id', responder });

        expect(() => (router as unknown as Loose).uri('user', { id: Symbol('id') })).toThrow(TypeError);
    });
});


describe('subdomain order', () => {
    it('is longest first and keeps registration order within a length', () => {
        let expected: string[] = [],
            names = ['bb', 'a', 'dddd', 'cc', 'eeee', 'b', 'a.b', 'bb', 'zz', 'ccc', 'DDDD'],
            router = new Router<string>();

        for (let name of names) {
            let value = name.toLowerCase();

            router.get({ path: '/', responder, subdomain: name });

            if (!expected.includes(value)) {
                expected.push(value);
                expected.sort((a, b) => b.length - a.length);
            }

            expect(router.subdomains).toEqual(expected);
        }

        expect(router.subdomains).toEqual(['dddd', 'eeee', 'a.b', 'ccc', 'bb', 'cc', 'zz', 'a', 'b']);
    });
});
