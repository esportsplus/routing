import { NeverAsync } from '@esportsplus/utilities';
import type { PACKAGE_NAME } from './constants';
import type { Router } from './router';


type AccumulateRoutes<Factories extends readonly RouteFactory<T>[], T, Acc extends Registry = { names: {}; paths: never }> =
    Factories extends readonly [infer F extends RouteFactory<T>, ...infer Rest extends readonly RouteFactory<T>[]]
        ? AccumulateRoutes<Rest, T, MergeRegistry<Acc, RegistryOf<F>>>
        : Acc;

type Bucket<Method extends string, Sub extends string> =
    `${Uppercase<Method>}|${Uppercase<Sub extends 'www' ? '' : Sub>}`;

type Cmp<A extends string, B extends string> =
    A extends `:${infer AN}`
        ? B extends `:${infer BN}` ? (Eq<AN, BN> extends true ? 'align' : 'conflict') : 'diverge'
        : A extends `*:${infer AN}`
            ? B extends `*:${infer BN}` ? (Eq<AN, BN> extends true ? 'align' : 'conflict') : 'diverge'
            : B extends `:${string}`
                ? 'diverge'
                : B extends `*:${string}`
                    ? 'diverge'
                    : Eq<A, B> extends true ? 'align' : 'diverge';

// The new paths that share everything before one of their parameters with a registered path that names it differently.
// Intersecting with a template literal filters the registered paths without instantiating a type for each, so only these
// few need the pairwise walk in PathsConflict.
type ConflictCandidates<Added extends string, Paths extends string> =
    Added extends `${infer Bk}|/${infer P}`
        ? HasRenamedParam<`/${P}`, Paths, `${Bk}|`> extends true ? Added : never
        : Added;

type ConflictWalk<E extends string, N extends string> =
    E extends `/${infer ES}/${infer ER}`
        ? N extends `/${infer NS}/${infer NR}`
            ? Cmp<ES, NS> extends 'conflict'
                ? true
                : Cmp<ES, NS> extends 'align' ? ConflictWalk<`/${ER}`, `/${NR}`> : false
            : N extends `/${infer NS}`
                ? Cmp<ES, NS> extends 'conflict' ? true : false
                : false
        : E extends `/${infer ES}`
            ? N extends `/${infer NS}/${string}`
                ? Cmp<ES, NS> extends 'conflict' ? true : false
                : N extends `/${infer NS}`
                    ? Cmp<ES, NS> extends 'conflict' ? true : false
                    : false
            : false;

type DuplicatePath<TRegistry extends Registry, TGroup extends Group, Method extends string, Sub extends string, Path extends string> =
    string extends Method
        ? ''
        : Extract<`${Bucket<Method, Sub extends '' ? TGroup['subdomain'] : Sub>}|${Shape<FullPath<TGroup, Path>>}`, ShapeKeysOfPaths<TRegistry['paths']>> extends never
            ? ''
            : `${typeof PACKAGE_NAME}: path '${FullPath<TGroup, Path>}' is already registered for ${Method}`;

type Eq<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

type EraseNames<Path extends string> =
    Path extends `/${infer Seg}/${infer Rest}`
        ? `/${EraseSeg<Seg>}${EraseNames<`/${Rest}`>}`
        : Path extends `/${infer Seg}`
            ? `/${EraseSeg<Seg>}`
            : '';

type EraseSeg<Seg extends string> =
    Seg extends `:${string}` ? ':' : Seg extends `*:${string}` ? '*' : Seg;

type Expand<Path extends string, Acc extends string = ''> =
    Path extends `/${infer Seg}/${infer Rest}`
        ? Seg extends `?:${infer N}`
            ? OrRoot<Acc> | Expand<`/${Rest}`, `${Acc}/:${N}`>
            : Expand<`/${Rest}`, `${Acc}/${Seg}`>
        : Path extends `/${infer Seg}`
            ? Seg extends `?:${infer N}`
                ? OrRoot<Acc> | `${Acc}/:${N}`
                : `${Acc}/${Seg}`
            : Acc;

type ExtractOptionalParams<Path extends string> =
    Path extends `/${infer Segment}/${infer Rest}`
        ? (Segment extends `?:${infer Param}` ? Param : never) | ExtractOptionalParams<`/${Rest}`>
        : Path extends `/${infer Segment}`
            ? (Segment extends `?:${infer Param}` ? Param : never)
            : never;

type ExtractRequiredParams<Path extends string> =
    Path extends `/${infer Segment}/${infer Rest}`
        ? (Segment extends `:${infer Param}` ? Param : never) | ExtractRequiredParams<`/${Rest}`>
        : Path extends `/${infer Segment}`
            ? (Segment extends `:${infer Param}` ? Param : never)
            : never;

type ExtractWildcardParams<Path extends string> =
    Path extends `/${infer Segment}/${infer Rest}`
        ? (Segment extends `*:${infer Param}` ? Param : never) | ExtractWildcardParams<`/${Rest}`>
        : Path extends `/${infer Segment}`
            ? (Segment extends `*:${infer Param}` ? Param : never)
            : never;

type FullName<TGroup extends Group, Name extends string> = `${TGroup['name']}${Name}`;

type FullPath<TGroup extends Group, Path extends string> = `${TGroup['path']}${Path}`;

type Group = { name: string; path: string; subdomain: string };

// '' stands for a path that is left out, so one typed 'string | undefined' becomes string
type GroupPath<G extends Partial<Group>> =
    G extends { path?: infer Path } ? Path extends string ? Path : '' : '';

type HasRenamedParam<Path extends string, Paths extends string, Prefix extends string> =
    Path extends `/${infer Seg}/${infer Rest}`
        ? IsRenamedParam<Paths, Prefix, Seg> extends true
            ? true
            : HasRenamedParam<`/${Rest}`, Paths, `${Prefix}/${Seg}`>
        : Path extends `/${infer Seg}`
            ? IsRenamedParam<Paths, Prefix, Seg>
            : false;

// Intersected with the option it rejects. A string there would reduce the option to never, and TypeScript would not print it.
type Invalid<Message extends string> = { error: Message };

// Whether a full path, with its subdomain appended, is a literal that starts with '/'. Any other can't be compared.
type IsKnownPath<Path extends string> =
    Path extends `/${string}` ? IsLiteral<Path> : false;

// Template literal types are index signatures in a record, as is string
type IsLiteral<Path extends string> = {} extends Record<Path, 1> ? false : true;

type IsRenamedParam<Paths extends string, Prefix extends string, Seg extends string> =
    Seg extends `:${string}` | `*:${string}`
        ? [Paths & `${Prefix}/${Seg extends `:${string}` ? ':' : '*:'}${string}`] extends [`${Prefix}/${Seg}` | `${Prefix}/${Seg}/${string}`]
            ? false
            : true
        : false;

type MergeGroup<TGroup extends Group, G extends Partial<Group>> = {
    name: `${TGroup['name']}${G extends { name?: infer N } ? N extends string ? N : '' : ''}`;
    path: `${TGroup['path']}${GroupPath<G>}`;
    subdomain: (G extends { subdomain?: infer S } ? S extends string ? S : '' : '') extends infer S extends string
        ? string extends S ? S : '' extends S ? TGroup['subdomain'] : S
        : never;
};

type MergeRegistry<A extends Registry, B extends Registry> =
    NextRegistry<A['names'] & B['names'], A['paths'] | B['paths']>['registry'];

type Middleware<T> = NeverAsync<(input: Request<T>, next: Next<T>) => T>;

type Next<T> = NeverAsync<(input: Request<T>) => T>;

// Written inline at each use, the inner object type would hold on to the registry it extends: a chain of routes nests one
// level per route and exceeds the compiler's instantiation depth at ~95. Alias arguments are resolved on every step
// instead. Callers read 'registry' so that the alias name stays out of consumers' error messages.
type NextRegistry<Names extends Registry['names'], Paths extends string> = {
    registry: { names: Names; paths: Paths };
};

type NormalSeg<Seg extends string> =
    Seg extends `:${string}` ? '/:' : Seg extends `*:${string}` ? '/*' : `/${Seg}`;

type Options<T> = {
    middleware?: Middleware<T>[];
    name?: string;
    path?: string;
    subdomain?: string;
};

type OrRoot<Path extends string> = Path extends '' ? '/' : Path;

type ParamConflict<TRegistry extends Registry, TGroup extends Group, Method extends string, Sub extends string, Path extends string> =
    string extends Method
        ? ''
        : PathsConflict<ConflictCandidates<`${Bucket<Method, Sub extends '' ? TGroup['subdomain'] : Sub>}|${Expand<FullPath<TGroup, Path>>}`, TRegistry['paths']>, TRegistry['paths']> extends true
                ? `${typeof PACKAGE_NAME}: parameter name at path '${FullPath<TGroup, Path>}' conflicts with an existing route for ${Method}`
            : '';

type PathParamsObject<Path extends string> =
    { [K in ExtractRequiredParams<Path>]: string | number } &
    { [K in ExtractOptionalParams<Path>]?: string | number } &
    { [K in ExtractWildcardParams<Path>]: string | number | (string | number)[] };

// The message for each of the methods that the path conflicts for
type PathError<TRegistry extends Registry, TGroup extends Group, Method extends string, Sub extends string, Path extends string> =
    Method extends Method
        ? DuplicatePath<TRegistry, TGroup, Method, Sub, Path> extends ''
            ? Exclude<ParamConflict<TRegistry, TGroup, Method, Sub, Path>, ''>
            : DuplicatePath<TRegistry, TGroup, Method, Sub, Path>
        : never;

type PathsConflict<A extends string, B extends string> =
    (A extends A
        ? B extends B
            ? Eq<A extends `${infer Bk}|/${string}` ? Bk : never, B extends `${infer Bk}|/${string}` ? Bk : never> extends true
                ? ConflictWalk<A extends `${string}|/${infer P}` ? `/${P}` : never, B extends `${string}|/${infer P}` ? `/${P}` : never> extends true
                    ? true
                    : never
                : never
            : never
        : never) extends never ? false : true;

type RegisterNames<TGroup extends Group, Name extends string, Path extends string> =
    string extends Name
        ? {}
        : Name extends ''
            ? {}
            : { [K in FullName<TGroup, Name>]: { path: FullPath<TGroup, Path> } };

type RegisterPaths<TGroup extends Group, Method extends string, Sub extends string, Path extends string> =
    string extends Method
        ? never
        : IsKnownPath<`${FullPath<TGroup, Path>}${Sub}`> extends true
            ? `${Bucket<Method, Sub>}|${Expand<FullPath<TGroup, Path>>}`
            : never;

type Registry = {
    names: Record<string, { path: string }>;
    paths: string;
};

type RegistryConflict<A extends Registry, B extends Registry> =
    SharedNames<A['names'], B['names']> extends never
        ? Extract<ShapeKeysOfPaths<A['paths']>, ShapeKeysOfPaths<B['paths']>> extends never
            ? PathsConflict<ConflictCandidates<B['paths'], A['paths']>, A['paths']> extends true
                ? `${typeof PACKAGE_NAME}: parameter name conflicts between route factories`
                : ''
            : `${typeof PACKAGE_NAME}: duplicate path between route factories`
        : `${typeof PACKAGE_NAME}: duplicate route name between route factories`;

type RegistryOf<F> =
    F extends (router: Router<infer _T, { names: {}; paths: never }, { name: ''; path: ''; subdomain: '' }>) => Router<infer _U, infer R extends Registry, infer _G extends Group>
        ? R
        : { names: {}; paths: never };

type Request<T> = {
    data: ReturnType<Router<T>['match']>;
    hostname: string;
    href: string;
    method: string;
    origin: string;
    path: string;
    port: string;
    protocol: string;
    query: Record<string, string>;
    subdomain?: string;
};

type Route<T> = {
    handler: Next<T>;
    name: string | null;
    path: string | null;
    subdomain: string | null;
};

type RouteFactory<T> = (router: Router<T, { names: {}; paths: never }, { name: ''; path: ''; subdomain: '' }>) => Router<T, Registry, Group>;

type RouteOptions<T> = Options<T> & {
    responder: Next<T>;
};

type SegmentError<Seg extends string, IsLast extends boolean> =
    Seg extends `?:${infer N}`
        ? N extends '' ? `${typeof PACKAGE_NAME}: parameter name must not be empty` : ''
        : Seg extends `*:${infer N}`
            ? N extends ''
                ? `${typeof PACKAGE_NAME}: parameter name must not be empty`
                : IsLast extends true ? '' : `${typeof PACKAGE_NAME}: wildcard parameter must be the last segment`
            : Seg extends `:${infer N}`
                ? N extends '' ? `${typeof PACKAGE_NAME}: parameter name must not be empty` : ''
                : Seg extends `${string}?:${string}`
                    ? `${typeof PACKAGE_NAME}: optional parameter must be its own segment ('/users/?:id')`
                    : Seg extends `${string}*:${string}`
                        ? `${typeof PACKAGE_NAME}: wildcard parameter must be its own segment ('/files/*:path')`
                        : '';

type SegmentsSyntax<Path extends string> =
    Path extends `/${infer Seg}/${infer Rest}`
        ? SegmentError<Seg, false> extends ''
            ? SegmentsSyntax<`/${Rest}`>
            : SegmentError<Seg, false>
        : Path extends `/${infer Seg}`
            ? SegmentError<Seg, true>
            : '';

type Shape<Path extends string, Acc extends string = ''> =
    Path extends `/${infer Seg}/${infer Rest}`
        ? Seg extends `?:${string}`
            ? OrRoot<Acc> | Shape<`/${Rest}`, `${Acc}/:`>
            : Shape<`/${Rest}`, `${Acc}${NormalSeg<Seg>}`>
        : Path extends `/${infer Seg}`
            ? Seg extends `?:${string}`
                ? OrRoot<Acc> | `${Acc}/:`
                : `${Acc}${NormalSeg<Seg>}`
            : Acc;

type ShapeKeysOfPaths<Paths extends string> =
    Paths extends `${infer B}|/${infer P}` ? `${B}|${EraseNames<`/${P}`>}` : never;

// The names in both. One below a group whose name isn't known is an index signature, which can't be compared.
type SharedNames<A, B, Name = keyof A & keyof B> =
    Name extends string
        ? [IsLiteral<Name>, A, B] extends [true, Record<Name, unknown>, Record<Name, unknown>] ? Name : never
        : never;

type SyntaxError<Path extends string> =
    Path extends `/${string}`
        ? SegmentsSyntax<Path>
        : `${typeof PACKAGE_NAME}: path '${Path}' must start with '/'`;

// Reads the path from its first '/', as the path of a group in front of it may not be known
type UriArguments<TRegistry extends Registry, Name extends keyof TRegistry['names']> =
    TRegistry['names'][Name]['path'] extends `${string}/${infer Rest}`
        ? UriParameters<`/${Rest}`>
        : [];

type UriParameters<P extends string> =
    [ExtractRequiredParams<P> | ExtractWildcardParams<P>] extends [never]
        ? [ExtractOptionalParams<P>] extends [never]
            ? []
            : [params?: PathParamsObject<P>]
        : [params: PathParamsObject<P>];

type ValidateFactories<Factories extends readonly RouteFactory<T>[], T, Acc extends Registry = { names: {}; paths: never }> =
    number extends Factories['length']
        ? Factories
        : Factories extends readonly [infer Factory extends RouteFactory<T>, ...infer Rest extends readonly RouteFactory<T>[]]
            ? RegistryConflict<Acc, RegistryOf<Factory>> extends ''
                ? [Factory, ...ValidateFactories<Rest, T, MergeRegistry<Acc, RegistryOf<Factory>>>]
                : [Factory & RegistryConflict<Acc, RegistryOf<Factory>>, ...Rest]
            : [];

type ValidateGroupPath<G extends Partial<Group>> =
    G extends { path: infer Path extends string }
        ? Path extends ''
            ? Path
            : IsLiteral<Path> extends true
                ? SyntaxError<Path> extends '' ? Path : Invalid<SyntaxError<Path>>
                : Path
        : string;

type ValidateName<TRegistry extends Registry, TGroup extends Group, Name extends string> =
    IsLiteral<FullName<TGroup, Name>> extends false
        ? Name
        : Name extends ''
            ? Name
            // Not 'keyof', which a name below a group whose name isn't known would match as an index signature
            : TRegistry['names'] extends Record<FullName<TGroup, Name>, unknown>
                ? Invalid<`${typeof PACKAGE_NAME}: route name '${FullName<TGroup, Name>}' is already in use`>
                : Name;

type ValidatePath<TRegistry extends Registry, TGroup extends Group, Method extends string, Sub extends string, Path extends string> =
    string extends Path
        ? Path
        : SyntaxError<Path> extends ''
            ? IsKnownPath<`${FullPath<TGroup, Path>}${Sub extends '' ? TGroup['subdomain'] : Sub}`> extends true
                // Inferred, so that a long chain of routes is not compared a second time for the message
                ? PathError<TRegistry, TGroup, Method, Sub, Path> extends infer Message extends string
                    ? [Message] extends [never] ? Path : Invalid<Message>
                    : never
                : Path
            : Invalid<SyntaxError<Path>>;


export type {
    AccumulateRoutes,
    Group, GroupPath,
    MergeGroup,
    Middleware,
    Next, NextRegistry,
    Options,
    PathParamsObject,
    RegisterNames, RegisterPaths,
    Registry,
    Request, Route, Router, RouteFactory, RouteOptions,
    UriArguments,
    ValidateFactories, ValidateGroupPath, ValidateName, ValidatePath
};
