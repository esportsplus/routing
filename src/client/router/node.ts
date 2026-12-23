import { Route } from '../types';


type Match<T> = {
    parameters?: Readonly<Record<string, string>>;
    route?: Readonly<Route<T>>;
};


function decode(value: string) {
    if (value.indexOf('%') === -1) {
        return value;
    }

    try {
        return decodeURIComponent(value);
    }
    catch {
        return value;
    }
}


class Node<T> {
    route: Route<T> | null = null;
    static: Map<string, Node<T>> | null = null;

    name: string | null = null;
    parameter: Node<T> | null = null;
    wildcard: Node<T> | null = null;


    add(path: string, route: Route<T>) {
        // oxlint-disable-next-line typescript/no-this-alias -- cursor that walks down from the root
        let node: Node<T> = this,
            segments = path.split('/');

        for (let i = segments[0] === '' ? 1 : 0, n = segments.length; i < n; i++) {
            let segment = segments[i],
                symbol = segment[0];

            if (symbol === ':') {
                if (!node.parameter) {
                    node.parameter = new Node<T>();
                    node.parameter.name = segment.slice(1);
                }

                node = node.parameter;
            }
            else if (symbol === '*') {
                if (!node.wildcard) {
                    node.wildcard = new Node<T>();
                    node.wildcard.name = segment.slice(2);
                }

                node = node.wildcard;
            }
            else {
                let next: Node<T> | undefined = node.static?.get(segment);

                if (!next) {
                    next = new Node<T>();
                    (node.static ??= new Map()).set(segment, next);
                }

                node = next;
            }
        }

        node.route = route;

        return node;
    }

    find(path: string): Match<T> {
        if (path !== '' && path[0] !== '/') {
            path = '/' + path;
        }

        return this.walk(path, path === '' ? -1 : 0) || { parameters: undefined, route: undefined };
    }

    // Tries a node's static child, then its parameter, then its wildcard, each with everything below it. Visits a node at
    // most once, so the size of the tree bounds the work. 'end' is the slash before the next segment, or -1 after the last.
    private walk(path: string, end: number, parameters?: Record<string, string>): Match<T> | undefined {
        // oxlint-disable-next-line typescript/no-this-alias -- cursor that walks down from this node
        let node: Node<T> | undefined = this,
            // Set while the caller or the wildcard may still need the parameters as they are
            shared = parameters !== undefined,
            wildcard: Node<T> | undefined,
            wildcardParameters: Record<string, string> | undefined,
            wildcardStart = 0;

        while (end !== -1) {
            let start = end + 1;

            end = path.indexOf('/', start);

            let segment = end === -1 ? path.slice(start) : path.slice(start, end);

            if (node.wildcard?.route) {
                shared = parameters !== undefined;
                wildcard = node.wildcard;
                wildcardParameters = parameters;
                wildcardStart = start;
            }

            let next: Node<T> | undefined = node.static?.get(segment),
                parameter: Node<T> | null = segment === '' ? null : node.parameter;

            if (next) {
                if (!parameter) {
                    node = next;
                    continue;
                }

                let match = next.walk(path, end, parameters);

                if (match) {
                    return match;
                }
            }

            if (!parameter) {
                node = undefined;
                break;
            }

            node = parameter;
            parameters = shared ? { ...parameters } : parameters || {};
            parameters[node.name!] = decode(segment);
            shared = false;
        }

        if (node?.route) {
            return { parameters, route: node.route };
        }

        if (wildcard) {
            (wildcardParameters ??= {})[wildcard.name!] = decode(path.slice(wildcardStart));

            return { parameters: wildcardParameters, route: wildcard.route! };
        }
    }
}


export { Node };
