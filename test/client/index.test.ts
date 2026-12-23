// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { effect, read, root, signal, write } from '@esportsplus/reactivity';
import { router } from '../../src/client/index';
import type { Request, Route, Router } from '../../src/client/types';


function fallback(request: Request<string>): string {
    return request.path;
}

function route(): Route<string> {
    return {
        handler: fallback,
        name: null,
        path: null,
        subdomain: null
    };
}

function setUrl(url: string) {
    window.location.href = url;
}


afterEach(() => {
    setUrl('http://localhost/');
    document.body.replaceChildren();
});


describe('client router', () => {
    it('redirect updates the reactive request', () => {
        let app = router((r: Router<string>) => r
                .get({ name: 'home', path: '/', responder: fallback })
                .get({ name: 'next', path: '/next', responder: fallback })
            ),
            match = app.middleware.match(route()),
            run = () => app.middleware(match, app.middleware.dispatch);

        expect(run()).toBe('/');
        app.redirect('next');
        expect(window.location.pathname).toBe('/next');
        expect(run()).toBe('/next');
    });

    it('matches the longest complete subdomain and exposes it', () => {
        setUrl('https://api-v2.example.com/');

        let app = router((r: Router<string>) => r
                .get({ path: '/', responder: (request) => request.subdomain || '', subdomain: 'api' })
                .get({ path: '/', responder: (request) => request.subdomain || '', subdomain: 'api-v2' })
            ),
            match = app.middleware.match(route()),
            run = () => app.middleware(match, app.middleware.dispatch);

        expect(run()).toBe('api-v2');

        setUrl('https://apiary.example.com/');
        app = router((r: Router<string>) => r.get({ path: '/', responder: (request) => request.subdomain || '', subdomain: 'api' }));
        match = app.middleware.match(route());
        run = () => app.middleware(match, app.middleware.dispatch);

        expect(run()).toBe('/');
    });

    it('builds the page under the owner rendering it', async () => {
        let runs = 0,
            source = signal(0),
            app = router((r: Router<string>) => r.get({
                name: 'home',
                path: '/',
                responder: (request) => {
                    effect(() => {
                        read(source);
                        runs++;
                    });

                    return request.path;
                }
            })),
            match = app.middleware.match(route()),
            release = root((dispose) => {
                app.middleware(match, app.middleware.dispatch);

                return dispose;
            });

        write(source, 1);
        await Promise.resolve();
        expect(runs).toBe(2);

        release();
        write(source, 2);
        await Promise.resolve();
        expect(runs).toBe(2);
    });

    it('keeps what the page reads from its caller', async () => {
        let renders = 0,
            source = signal(0),
            app = router((r: Router<string>) => r.get({
                name: 'home',
                path: '/',
                responder: (request) => {
                    read(source);

                    return request.path;
                }
            })),
            match = app.middleware.match(route());

        root(() => effect(() => {
            app.middleware(match, app.middleware.dispatch);
            renders++;
        }));

        write(source, 1);
        await Promise.resolve();
        expect(renders).toBe(1);
    });

    it('runs only the stages of the current middleware() call', () => {
        let app = router((r: Router<string>) => r.get({ name: 'home', path: '/', responder: fallback })),
            runs: string[] = [],
            stage = (label: string) => (request: Request<string>, next: (request: Request<string>) => string) => {
                runs.push(label);

                return next(request);
            },
            stages = [stage('a'), () => 'x'];

        expect(app.middleware(...stages)).toBe('x');
        expect(app.middleware(stage('b'), () => 'y')).toBe('y');
        expect(app.middleware(...stages)).toBe('x');
        expect(runs).toEqual(['a', 'b', 'a']);
        expect(stages.length).toBe(2);
    });

    it('keeps the query object while the search is unchanged', async () => {
        setUrl('http://localhost/?a=1&b=2');

        let app = router((r: Router<string>) => r
                .get({ name: 'home', path: '/', responder: fallback })
                .get({ name: 'next', path: '/next', responder: fallback })
            ),
            reads = 0,
            request!: Request<string>;

        app.middleware((input) => {
            request = input;

            return '';
        });

        root(() => effect(() => {
            reads += request.query ? 1 : 0;
        }));

        let query = request.query;

        expect(query).toEqual({ a: '1', b: '2' });
        expect(reads).toBe(1);

        window.history.pushState(null, '', '/next?a=1&b=2');
        window.dispatchEvent(new Event('popstate'));
        await Promise.resolve();
        expect(request.path).toBe('/next');
        expect(request.query).toBe(query);
        expect(reads).toBe(1);

        app.redirect('home');
        await Promise.resolve();
        expect(request.query).toEqual({});
        expect(reads).toBe(2);

        query = request.query;
        app.redirect('next');
        await Promise.resolve();
        expect(request.query).toBe(query);
        expect(reads).toBe(2);
    });

    it('round-trips a parameter through the address bar', async () => {
        let app = router((r: Router<string>) => r.get({
                name: 'user',
                path: '/users/:id',
                responder: (request) => request.data.parameters!.id
            })),
            match = app.middleware.match(route());

        for (let id of ['a/b?c#d', '%2F', '100%', 'é 🙂', '%E0%A4%A']) {
            app.redirect('user', { id });
            await Promise.resolve();
            expect(window.location.pathname).toBe('/users/' + encodeURIComponent(id));
            expect(window.location.search + window.location.hash).toBe('');
            expect(app.middleware(match, app.middleware.dispatch)).toBe(id);
        }
    });
});
