// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { router } from '../../src/client/index';
import type { Request, Router } from '../../src/client/types';


function resolve(hostname: string, subdomains: string[]) {
    window.location.href = `https://${hostname}/`;

    let app = router((r: Router<string>) => {
            for (let subdomain of subdomains) {
                r.get({ path: '/', responder: (request: Request<string>) => `${subdomain}|${request.subdomain}`, subdomain });
            }

            return r;
        }),
        match = app.middleware.match({
            handler: (request) => `fallback|${request.subdomain}`,
            name: null,
            path: null,
            subdomain: null
        }),
        result = app.middleware(match, app.middleware.dispatch);

    app.shutdown();

    return result;
}


afterEach(() => {
    window.location.href = 'http://localhost/';
});


describe('subdomain matching', () => {
    it.each([
        ['api.example.com', ['api'], 'api|api'],
        ['API.example.com', ['api'], 'api|api'],
        ['api.example.com', ['API'], 'API|api'],
        ['apix.example.com', ['api'], 'fallback|undefined'],
        ['x.api.example.com', ['api'], 'fallback|undefined'],
        ['v1.api.example.com', ['v1', 'v1.api'], 'v1.api|v1.api'],
        ['v1.app.example.com', ['v1.api', 'v1'], 'v1|v1'],
        ['api', ['api'], 'fallback|undefined'],
        ['example.com', ['example'], 'example|example'],
        ['127.0.0.1', ['127'], '127|127']
    ])('resolves %s against %j', (hostname, subdomains, expected) => {
        expect(resolve(hostname, subdomains)).toBe(expected);
    });
});
