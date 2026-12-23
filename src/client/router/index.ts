import { ON_DELETE, ON_GET, ON_POST, ON_PUT, PACKAGE_NAME } from '../constants';
import { Node } from './node';
import type { Group, GroupPath, MergeGroup, Middleware, Next, NextRegistry, Options, RegisterNames, RegisterPaths, Registry, Request, Route, RouteOptions, UriArguments, ValidateGroupPath, ValidateName, ValidatePath } from '../types';


// A parameter's symbol and name, or '' and the literal text between parameters
type Segment = [symbol: string, value: string];


// '__proto__' as the name of a parameter, which an object can't hold as a plain property
const PROTO_PARAMETER = /\/(?::|[*?][^/])__proto__(?:\/|$)/;

// Anything encodeURIComponent changes. Testing first is several times faster than calling it on every value.
const UNSAFE = /[^\w!'()*.~-]/;


const build = <T>(stages: Middleware<T>[]): Next<T> => {
    let chain: Next<T> = () => { throw new Error(`${PACKAGE_NAME}: final stage did not return a value`); };

    for (let i = stages.length - 1; i >= 0; i--) {
        let next = chain,
            stage = stages[i];

        chain = (input: Request<T>) => stage(input, next);
    }

    return chain;
};

function compile(path: string) {
    let segments: Segment[] = [],
        start = 0;

    for (let end = 0, i = 0; end !== -1; i = end) {
        let symbol = path[i + 1];

        end = path.indexOf('/', i + 1);

        if (symbol === ':' || symbol === '*' || symbol === '?') {
            if (start < i) {
                segments.push(['', path.slice(start, i)]);
            }

            start = end === -1 ? path.length : end;
            segments.push([symbol, path.slice(i + (symbol === ':' ? 2 : 3), start)]);
        }
    }

    if (start < path.length) {
        segments.push(['', path.slice(start)]);
    }

    return segments;
}

function encode(value: string | number | undefined) {
    let text = `${value ?? ''}`;

    return UNSAFE.test(text) ? encodeURIComponent(text.toWellFormed()) : text;
}

function encodeWildcard(value: string | number | undefined) {
    let text = encode(value);

    return text.indexOf('%2F') === -1 ? text : text.replaceAll('%2F', '/');
}

function normalize(path: string) {
    if (path) {
        if (path[0] !== '/') {
            path = '/' + path;
        }

        if (path.length > 1 && path[path.length - 1] === '/') {
            path = path.slice(0, -1);
        }
    }

    return path || '/';
}

// A parameter can be named like an inherited property, such as 'constructor'
function own<T>(values: Record<string, T>, name: string) {
    return Object.hasOwn(values, name) ? values[name] : undefined;
}

function set<T>(state: { name: string | null; path: string | null; subdomain: string | null }, middleware: Middleware<T>[], options: Options<T> | RouteOptions<T>) {
    if (options.middleware) {
        for (let i = 0, n = options.middleware.length; i < n; i++) {
            middleware.push(options.middleware[i]);
        }
    }

    if ('responder' in options) {
        middleware.push((options as RouteOptions<T>).responder);
    }

    if (options.name) {
        state.name = (state.name || '') + options.name;
    }

    if (options.path) {
        state.path = (state.path || '') + options.path;
    }

    if (options.subdomain) {
        state.subdomain = options.subdomain;
    }
}


class Router<T, TRegistry extends Registry = { names: {}; paths: never }, TGroup extends Group = { name: ''; path: ''; subdomain: '' }> {
    bucket: Record<string, Record<string, { root: Node<T>, static: Record<string, Route<T>> }>> = {};
    groups: Options<T>[] = [];
    routes: Record<string, Route<T>> = {};
    private segments: Record<string, Segment[] | null> = {};
    subdomains: string[] | null = null;


    private add(method: string, path: string, route: Route<T>) {
        let bucket = (this.bucket[method] ??= {})[route.subdomain || ''] ??= {
                root: new Node(),
                static: {}
            };

        if (path.indexOf(':') === -1) {
            bucket.static[path] = route;
        }
        else {
            bucket.root.add(path, route);
        }
    }

    private as<TRegistry2 extends Registry, TGroup2 extends Group>(): Router<T, TRegistry2, TGroup2> {
        return this as Router<T, Registry, Group> as Router<T, TRegistry2, TGroup2>;
    }

    private create(options: RouteOptions<T>): Route<T> {
        let groups = this.groups,
            middleware: Middleware<T>[] = [],
            state = {
                name: null as string | null,
                path: null as string | null,
                subdomain: null as string | null
            };

        for (let i = 0, n = groups.length; i < n; i++) {
            set(state, middleware, groups[i]);
        }

        set(state, middleware, options);

        if (state.path) {
            state.path = normalize(state.path);
        }

        if (state.subdomain) {
            state.subdomain = state.subdomain.toLowerCase();

            if (state.subdomain === 'www') {
                state.subdomain = '';
            }
        }

        return {
            handler: build(middleware),
            name: state.name,
            path: state.path,
            subdomain: state.subdomain
        };
    }

    private register(methods: readonly string[], options: RouteOptions<T>) {
        let route = this.create(options),
            path = route.path,
            subdomain = route.subdomain;

        if (path && PROTO_PARAMETER.test(path)) {
            throw new Error(`${PACKAGE_NAME}: parameter name at path '${path}' must not be '__proto__'`);
        }

        if (route.name) {
            this.routes[route.name] = route;
            this.segments[route.name] = path ? compile(path) : null;
        }

        if (path) {
            for (let i = 0, n = methods.length; i < n; i++) {
                let method = methods[i].toUpperCase();

                if (path.indexOf('/?:') !== -1) {
                    let segments = path.split('/'),
                        url = '';

                    for (let j = 0, m = segments.length; j < m; j++) {
                        let segment = segments[j];

                        if (segment[0] === '?') {
                            this.add(method, url || '/', route);
                            url += '/:' + segment.slice(2);
                        }
                        else if (segment) {
                            url += '/' + segment;
                        }
                    }

                    this.add(method, url, route);
                }
                else {
                    this.add(method, path, route);
                }
            }
        }

        if (subdomain) {
            let subdomains = this.subdomains ??= [];

            if (subdomains.indexOf(subdomain) === -1) {
                let i = subdomains.length;

                // Longest first, registration order within a length
                while (i > 0 && subdomains[i - 1].length < subdomain.length) {
                    i--;
                }

                subdomains.splice(i, 0, subdomain);
            }
        }
    }


    delete<const Name extends string = '', const Path extends string = string, const Sub extends string = ''>(
        options: RouteOptions<T>
            & { name?: Name; path?: Path; subdomain?: Sub }
            & { name?: ValidateName<TRegistry, TGroup, Name>; path?: ValidatePath<TRegistry, TGroup, 'DELETE', Sub, Path> }
    ): Router<T, NextRegistry<
        TRegistry['names'] & RegisterNames<TGroup, Name, Path>,
        TRegistry['paths'] | RegisterPaths<TGroup, 'DELETE', Sub extends '' ? TGroup['subdomain'] : Sub, Path>
    >['registry'], TGroup> {
        this.register(ON_DELETE, options);
        return this.as();
    }

    get<const Name extends string = '', const Path extends string = string, const Sub extends string = ''>(
        options: RouteOptions<T>
            & { name?: Name; path?: Path; subdomain?: Sub }
            & { name?: ValidateName<TRegistry, TGroup, Name>; path?: ValidatePath<TRegistry, TGroup, 'GET', Sub, Path> }
    ): Router<T, NextRegistry<
        TRegistry['names'] & RegisterNames<TGroup, Name, Path>,
        TRegistry['paths'] | RegisterPaths<TGroup, 'GET', Sub extends '' ? TGroup['subdomain'] : Sub, Path>
    >['registry'], TGroup> {
        this.register(ON_GET, options);
        return this.as();
    }

    group<const G extends Partial<Group>>(options: Options<T> & G & { path?: ValidateGroupPath<G> }): {
        routes: <R extends { names: Record<string, { path: string }>; paths: string } = TRegistry>(
            fn: (router: Router<T, TRegistry, {
                name: MergeGroup<TGroup, G>['name'];
                path: `${TGroup['path']}${GroupPath<G>}`;
                subdomain: MergeGroup<TGroup, G>['subdomain'];
            }>) => Router<T, R, {
                name: MergeGroup<TGroup, G>['name'];
                path: `${TGroup['path']}${GroupPath<G>}`;
                subdomain: MergeGroup<TGroup, G>['subdomain'];
            }> | void
        ) => Router<T, R, TGroup>;
    } {
        return {
            routes: (fn) => {
                this.groups.push(options);

                try {
                    fn(this.as<TRegistry, MergeGroup<TGroup, G>>());
                }
                finally {
                    this.groups.pop();
                }

                return this.as();
            }
        };
    }

    match(method: string, path: string, subdomain?: string | null): {
        parameters?: Readonly<Record<string, string>>;
        route?: Readonly<Route<T>>;
    } {
        let bucket = this.bucket[method]?.[subdomain || ''];

        if (!bucket) {
            return {};
        }

        path = normalize(path);

        // Starts with '/', so it can't name an inherited property
        let route = bucket.static[path];

        if (route) {
            return { route };
        }

        return bucket.root.find(path);
    }

    on<const Methods extends readonly string[], const Name extends string = '', const Path extends string = string, const Sub extends string = ''>(
        methods: Methods,
        options: RouteOptions<T>
            & { name?: Name; path?: Path; subdomain?: Sub }
            & { name?: ValidateName<TRegistry, TGroup, Name>; path?: ValidatePath<TRegistry, TGroup, Methods[number], Sub, Path> }
    ): Router<T, NextRegistry<
        TRegistry['names'] & RegisterNames<TGroup, Name, Path>,
        TRegistry['paths'] | RegisterPaths<TGroup, Methods[number], Sub extends '' ? TGroup['subdomain'] : Sub, Path>
    >['registry'], TGroup> {
        this.register(methods, options);
        return this.as();
    }

    post<const Name extends string = '', const Path extends string = string, const Sub extends string = ''>(
        options: RouteOptions<T>
            & { name?: Name; path?: Path; subdomain?: Sub }
            & { name?: ValidateName<TRegistry, TGroup, Name>; path?: ValidatePath<TRegistry, TGroup, 'POST', Sub, Path> }
    ): Router<T, NextRegistry<
        TRegistry['names'] & RegisterNames<TGroup, Name, Path>,
        TRegistry['paths'] | RegisterPaths<TGroup, 'POST', Sub extends '' ? TGroup['subdomain'] : Sub, Path>
    >['registry'], TGroup> {
        this.register(ON_POST, options);
        return this.as();
    }

    put<const Name extends string = '', const Path extends string = string, const Sub extends string = ''>(
        options: RouteOptions<T>
            & { name?: Name; path?: Path; subdomain?: Sub }
            & { name?: ValidateName<TRegistry, TGroup, Name>; path?: ValidatePath<TRegistry, TGroup, 'PUT', Sub, Path> }
    ): Router<T, NextRegistry<
        TRegistry['names'] & RegisterNames<TGroup, Name, Path>,
        TRegistry['paths'] | RegisterPaths<TGroup, 'PUT', Sub extends '' ? TGroup['subdomain'] : Sub, Path>
    >['registry'], TGroup> {
        this.register(ON_PUT, options);
        return this.as();
    }

    uri<Name extends keyof TRegistry['names'] & string>(name: Name, ...values: UriArguments<TRegistry, Name>): string {
        let input = ((values as readonly (Record<string, string | number | (string | number)[]> | (string | number)[])[])[0] ?? {}) as Record<string, string | number | (string | number)[]> | (string | number)[],
            array = Array.isArray(input),
            named = input as Record<string, string | number | (string | number)[]>,
            positional = input as (string | number)[],
            segments = this.segments[name]!,
            uri = '',
            v = 0;

        for (let i = 0, n = segments.length; i < n; i++) {
            let segment = segments[i],
                symbol = segment[0];

            if (symbol === '') {
                uri += segment[1];
            }
            else if (symbol === '*') {
                if (array) {
                    for (let n = positional.length; v < n; v++) {
                        uri += '/' + encodeWildcard(positional[v]);
                    }
                }
                else {
                    let value = own(named, segment[1]);

                    if (Array.isArray(value)) {
                        for (let j = 0, m = value.length; j < m; j++) {
                            uri += '/' + encodeWildcard(value[j]);
                        }
                    }
                    else {
                        uri += '/' + encodeWildcard(value);
                    }
                }

                break;
            }
            else {
                let value = (array ? positional[v++] : own(named, segment[1])) as string | number | undefined;

                if (value === undefined && symbol === '?') {
                    break;
                }

                uri += '/' + encode(value);
            }
        }

        return uri;
    }
}


export { build, Router };
