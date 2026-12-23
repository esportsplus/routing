import { router } from '../../src/client/index';
import { Router } from '../../src/client/router';


let noop = () => 'x';


// ── Parameter-name conflicts found through the prefilter ───────────
new Router<string>()
    .get({ path: '/a/:x/b/:y', responder: noop })
    // @ts-expect-error the second parameter of a shared prefix is renamed
    .get({ path: '/a/:x/b/:z/c', responder: noop });

new Router<string>()
    .get({ path: '/a/:x/b/:y', responder: noop })
    .get({ path: '/a/:x/c/:z', responder: noop })
    .get({ path: '/:other', responder: noop });

new Router<string>()
    .get({ path: '/files/*:path', responder: noop })
    .get({ path: '/files/:id', responder: noop })
    .get({ path: '/files/:id/*:rest', responder: noop })
    // @ts-expect-error a wildcard is renamed
    .get({ path: '/files/*:rest', responder: noop });

new Router<string>()
    .get({ path: '/users/:id', responder: noop })
    // A name that only starts like the registered one is still a different name
    // @ts-expect-error parameter name conflicts with an existing route
    .get({ path: '/users/:ids/posts', responder: noop });

new Router<string>()
    .get({ path: '/users/?:id/?:tab', responder: noop })
    // @ts-expect-error an optional parameter is renamed
    .get({ path: '/users/:id/:section/edit', responder: noop });

new Router<string>()
    .get({ path: '/users/:id/posts', responder: noop })
    .post({ path: '/users/:uid/posts', responder: noop })
    .get({ path: '/users/:uid/posts', responder: noop, subdomain: 'api' });

new Router<string>()
    .group({ path: '/orgs/:org' })
    .routes((r) => r
        .get({ path: '/teams/:team', responder: noop })
        // @ts-expect-error parameter name conflicts with an existing route
        .get({ path: '/teams/:id/edit', responder: noop })
    );

// Template literal types do not reduce when intersected, so these reach the pairwise check
declare let slug: `/pages/${string}`;

new Router<string>()
    .get({ path: slug, responder: noop })
    .get({ path: '/:page', responder: noop })
    .post({ path: '/pages/:page/edit', responder: noop });

router(
    // @ts-expect-error parameter name conflicts between route factories
    (r) => r.get({ path: '/users/:id/posts', responder: noop }),
    (r) => r.get({ path: '/users/:uid/comments', responder: noop })
);


// ── A registry-generic helper still returns what it received ───────
function passthrough<R extends { names: Record<string, { path: string }>; paths: string }>(r: import('../../src/client/types').Router<string, R>) {
    let next: import('../../src/client/types').Router<string, R> = r.get({ responder: noop });

    return next;
}

passthrough(new Router<string>().get({ name: 'kept', path: '/kept/:id', responder: noop })).uri('kept', { id: 1 });


// ── 150 routes on one chain (previously failed at ~95 with TS2589) ─
let chain = router(
    (r) => r
        .get({ name: 'r000', path: '/s000', responder: noop })
        .get({ name: 'r001', path: '/s001/:id', responder: noop })
        .get({ name: 'r002', path: '/s002/:id/edit', responder: noop })
        .get({ name: 'r003', path: '/s003/archive/?:page', responder: noop })
        .get({ name: 'r004', path: '/s004', responder: noop })
        .get({ name: 'r005', path: '/s005', responder: noop })
        .get({ name: 'r006', path: '/s006/:id', responder: noop })
        .get({ name: 'r007', path: '/s007/:id/edit', responder: noop })
        .get({ name: 'r008', path: '/s008/archive/?:page', responder: noop })
        .get({ name: 'r009', path: '/s009', responder: noop })
        .get({ name: 'r010', path: '/s010', responder: noop })
        .get({ name: 'r011', path: '/s011/:id', responder: noop })
        .get({ name: 'r012', path: '/s012/:id/edit', responder: noop })
        .get({ name: 'r013', path: '/s013/archive/?:page', responder: noop })
        .get({ name: 'r014', path: '/s014', responder: noop })
        .get({ name: 'r015', path: '/s015', responder: noop })
        .get({ name: 'r016', path: '/s016/:id', responder: noop })
        .get({ name: 'r017', path: '/s017/:id/edit', responder: noop })
        .get({ name: 'r018', path: '/s018/archive/?:page', responder: noop })
        .get({ name: 'r019', path: '/s019', responder: noop })
        .get({ name: 'r020', path: '/s020', responder: noop })
        .get({ name: 'r021', path: '/s021/:id', responder: noop })
        .get({ name: 'r022', path: '/s022/:id/edit', responder: noop })
        .get({ name: 'r023', path: '/s023/archive/?:page', responder: noop })
        .get({ name: 'r024', path: '/s024', responder: noop })
        .get({ name: 'r025', path: '/s025', responder: noop })
        .get({ name: 'r026', path: '/s026/:id', responder: noop })
        .get({ name: 'r027', path: '/s027/:id/edit', responder: noop })
        .get({ name: 'r028', path: '/s028/archive/?:page', responder: noop })
        .get({ name: 'r029', path: '/s029', responder: noop })
        .get({ name: 'r030', path: '/s030', responder: noop })
        .get({ name: 'r031', path: '/s031/:id', responder: noop })
        .get({ name: 'r032', path: '/s032/:id/edit', responder: noop })
        .get({ name: 'r033', path: '/s033/archive/?:page', responder: noop })
        .get({ name: 'r034', path: '/s034', responder: noop })
        .get({ name: 'r035', path: '/s035', responder: noop })
        .get({ name: 'r036', path: '/s036/:id', responder: noop })
        .get({ name: 'r037', path: '/s037/:id/edit', responder: noop })
        .get({ name: 'r038', path: '/s038/archive/?:page', responder: noop })
        .get({ name: 'r039', path: '/s039', responder: noop })
        .get({ name: 'r040', path: '/s040', responder: noop })
        .get({ name: 'r041', path: '/s041/:id', responder: noop })
        .get({ name: 'r042', path: '/s042/:id/edit', responder: noop })
        .get({ name: 'r043', path: '/s043/archive/?:page', responder: noop })
        .get({ name: 'r044', path: '/s044', responder: noop })
        .get({ name: 'r045', path: '/s045', responder: noop })
        .get({ name: 'r046', path: '/s046/:id', responder: noop })
        .get({ name: 'r047', path: '/s047/:id/edit', responder: noop })
        .get({ name: 'r048', path: '/s048/archive/?:page', responder: noop })
        .get({ name: 'r049', path: '/s049', responder: noop })
        .get({ name: 'r050', path: '/s050', responder: noop })
        .get({ name: 'r051', path: '/s051/:id', responder: noop })
        .get({ name: 'r052', path: '/s052/:id/edit', responder: noop })
        .get({ name: 'r053', path: '/s053/archive/?:page', responder: noop })
        .get({ name: 'r054', path: '/s054', responder: noop })
        .get({ name: 'r055', path: '/s055', responder: noop })
        .get({ name: 'r056', path: '/s056/:id', responder: noop })
        .get({ name: 'r057', path: '/s057/:id/edit', responder: noop })
        .get({ name: 'r058', path: '/s058/archive/?:page', responder: noop })
        .get({ name: 'r059', path: '/s059', responder: noop })
        .get({ name: 'r060', path: '/s060', responder: noop })
        .get({ name: 'r061', path: '/s061/:id', responder: noop })
        .get({ name: 'r062', path: '/s062/:id/edit', responder: noop })
        .get({ name: 'r063', path: '/s063/archive/?:page', responder: noop })
        .get({ name: 'r064', path: '/s064', responder: noop })
        .get({ name: 'r065', path: '/s065', responder: noop })
        .get({ name: 'r066', path: '/s066/:id', responder: noop })
        .get({ name: 'r067', path: '/s067/:id/edit', responder: noop })
        .get({ name: 'r068', path: '/s068/archive/?:page', responder: noop })
        .get({ name: 'r069', path: '/s069', responder: noop })
        .get({ name: 'r070', path: '/s070', responder: noop })
        .get({ name: 'r071', path: '/s071/:id', responder: noop })
        .get({ name: 'r072', path: '/s072/:id/edit', responder: noop })
        .get({ name: 'r073', path: '/s073/archive/?:page', responder: noop })
        .get({ name: 'r074', path: '/s074', responder: noop })
        .get({ name: 'r075', path: '/s075', responder: noop })
        .get({ name: 'r076', path: '/s076/:id', responder: noop })
        .get({ name: 'r077', path: '/s077/:id/edit', responder: noop })
        .get({ name: 'r078', path: '/s078/archive/?:page', responder: noop })
        .get({ name: 'r079', path: '/s079', responder: noop })
        .get({ name: 'r080', path: '/s080', responder: noop })
        .get({ name: 'r081', path: '/s081/:id', responder: noop })
        .get({ name: 'r082', path: '/s082/:id/edit', responder: noop })
        .get({ name: 'r083', path: '/s083/archive/?:page', responder: noop })
        .get({ name: 'r084', path: '/s084', responder: noop })
        .get({ name: 'r085', path: '/s085', responder: noop })
        .get({ name: 'r086', path: '/s086/:id', responder: noop })
        .get({ name: 'r087', path: '/s087/:id/edit', responder: noop })
        .get({ name: 'r088', path: '/s088/archive/?:page', responder: noop })
        .get({ name: 'r089', path: '/s089', responder: noop })
        .get({ name: 'r090', path: '/s090', responder: noop })
        .get({ name: 'r091', path: '/s091/:id', responder: noop })
        .get({ name: 'r092', path: '/s092/:id/edit', responder: noop })
        .get({ name: 'r093', path: '/s093/archive/?:page', responder: noop })
        .get({ name: 'r094', path: '/s094', responder: noop })
        .get({ name: 'r095', path: '/s095', responder: noop })
        .get({ name: 'r096', path: '/s096/:id', responder: noop })
        .get({ name: 'r097', path: '/s097/:id/edit', responder: noop })
        .get({ name: 'r098', path: '/s098/archive/?:page', responder: noop })
        .get({ name: 'r099', path: '/s099', responder: noop })
        .get({ name: 'r100', path: '/s100', responder: noop })
        .get({ name: 'r101', path: '/s101/:id', responder: noop })
        .get({ name: 'r102', path: '/s102/:id/edit', responder: noop })
        .get({ name: 'r103', path: '/s103/archive/?:page', responder: noop })
        .get({ name: 'r104', path: '/s104', responder: noop })
        .get({ name: 'r105', path: '/s105', responder: noop })
        .get({ name: 'r106', path: '/s106/:id', responder: noop })
        .get({ name: 'r107', path: '/s107/:id/edit', responder: noop })
        .get({ name: 'r108', path: '/s108/archive/?:page', responder: noop })
        .get({ name: 'r109', path: '/s109', responder: noop })
        .get({ name: 'r110', path: '/s110', responder: noop })
        .get({ name: 'r111', path: '/s111/:id', responder: noop })
        .get({ name: 'r112', path: '/s112/:id/edit', responder: noop })
        .get({ name: 'r113', path: '/s113/archive/?:page', responder: noop })
        .get({ name: 'r114', path: '/s114', responder: noop })
        .get({ name: 'r115', path: '/s115', responder: noop })
        .get({ name: 'r116', path: '/s116/:id', responder: noop })
        .get({ name: 'r117', path: '/s117/:id/edit', responder: noop })
        .get({ name: 'r118', path: '/s118/archive/?:page', responder: noop })
        .get({ name: 'r119', path: '/s119', responder: noop })
        .get({ name: 'r120', path: '/s120', responder: noop })
        .get({ name: 'r121', path: '/s121/:id', responder: noop })
        .get({ name: 'r122', path: '/s122/:id/edit', responder: noop })
        .get({ name: 'r123', path: '/s123/archive/?:page', responder: noop })
        .get({ name: 'r124', path: '/s124', responder: noop })
        .get({ name: 'r125', path: '/s125', responder: noop })
        .get({ name: 'r126', path: '/s126/:id', responder: noop })
        .get({ name: 'r127', path: '/s127/:id/edit', responder: noop })
        .get({ name: 'r128', path: '/s128/archive/?:page', responder: noop })
        .get({ name: 'r129', path: '/s129', responder: noop })
        .get({ name: 'r130', path: '/s130', responder: noop })
        .get({ name: 'r131', path: '/s131/:id', responder: noop })
        .get({ name: 'r132', path: '/s132/:id/edit', responder: noop })
        .get({ name: 'r133', path: '/s133/archive/?:page', responder: noop })
        .get({ name: 'r134', path: '/s134', responder: noop })
        .get({ name: 'r135', path: '/s135', responder: noop })
        .get({ name: 'r136', path: '/s136/:id', responder: noop })
        .get({ name: 'r137', path: '/s137/:id/edit', responder: noop })
        .get({ name: 'r138', path: '/s138/archive/?:page', responder: noop })
        .get({ name: 'r139', path: '/s139', responder: noop })
        .get({ name: 'r140', path: '/s140', responder: noop })
        .get({ name: 'r141', path: '/s141/:id', responder: noop })
        .get({ name: 'r142', path: '/s142/:id/edit', responder: noop })
        .get({ name: 'r143', path: '/s143/archive/?:page', responder: noop })
        .get({ name: 'r144', path: '/s144', responder: noop })
        .get({ name: 'r145', path: '/s145', responder: noop })
        .get({ name: 'r146', path: '/s146/:id', responder: noop })
        .get({ name: 'r147', path: '/s147/:id/edit', responder: noop })
        .get({ name: 'r148', path: '/s148/archive/?:page', responder: noop })
        .get({ name: 'r149', path: '/s149', responder: noop })
);

chain.uri('r000');
chain.uri('r149');
chain.uri('r146', { id: 1 });
// @ts-expect-error required parameter cannot be omitted
chain.uri('r146');
// @ts-expect-error unregistered name
chain.uri('r150');


// ── Validation still works at the end of a long chain ──────────────
new Router<string>()
    .group({ path: '/deep' })
    .routes((r) => r
        .get({ name: 'd000', path: '/d000/:id', responder: noop })
        .get({ name: 'd001', path: '/d001/:id', responder: noop })
        .get({ name: 'd002', path: '/d002/:id', responder: noop })
        .get({ name: 'd003', path: '/d003/:id', responder: noop })
        .get({ name: 'd004', path: '/d004/:id', responder: noop })
        .get({ name: 'd005', path: '/d005/:id', responder: noop })
        .get({ name: 'd006', path: '/d006/:id', responder: noop })
        .get({ name: 'd007', path: '/d007/:id', responder: noop })
        .get({ name: 'd008', path: '/d008/:id', responder: noop })
        .get({ name: 'd009', path: '/d009/:id', responder: noop })
        .get({ name: 'd010', path: '/d010/:id', responder: noop })
        .get({ name: 'd011', path: '/d011/:id', responder: noop })
        .get({ name: 'd012', path: '/d012/:id', responder: noop })
        .get({ name: 'd013', path: '/d013/:id', responder: noop })
        .get({ name: 'd014', path: '/d014/:id', responder: noop })
        .get({ name: 'd015', path: '/d015/:id', responder: noop })
        .get({ name: 'd016', path: '/d016/:id', responder: noop })
        .get({ name: 'd017', path: '/d017/:id', responder: noop })
        .get({ name: 'd018', path: '/d018/:id', responder: noop })
        .get({ name: 'd019', path: '/d019/:id', responder: noop })
        .get({ name: 'd020', path: '/d020/:id', responder: noop })
        .get({ name: 'd021', path: '/d021/:id', responder: noop })
        .get({ name: 'd022', path: '/d022/:id', responder: noop })
        .get({ name: 'd023', path: '/d023/:id', responder: noop })
        .get({ name: 'd024', path: '/d024/:id', responder: noop })
        .get({ name: 'd025', path: '/d025/:id', responder: noop })
        .get({ name: 'd026', path: '/d026/:id', responder: noop })
        .get({ name: 'd027', path: '/d027/:id', responder: noop })
        .get({ name: 'd028', path: '/d028/:id', responder: noop })
        .get({ name: 'd029', path: '/d029/:id', responder: noop })
        .get({ name: 'd030', path: '/d030/:id', responder: noop })
        .get({ name: 'd031', path: '/d031/:id', responder: noop })
        .get({ name: 'd032', path: '/d032/:id', responder: noop })
        .get({ name: 'd033', path: '/d033/:id', responder: noop })
        .get({ name: 'd034', path: '/d034/:id', responder: noop })
        .get({ name: 'd035', path: '/d035/:id', responder: noop })
        .get({ name: 'd036', path: '/d036/:id', responder: noop })
        .get({ name: 'd037', path: '/d037/:id', responder: noop })
        .get({ name: 'd038', path: '/d038/:id', responder: noop })
        .get({ name: 'd039', path: '/d039/:id', responder: noop })
        .get({ name: 'd040', path: '/d040/:id', responder: noop })
        .get({ name: 'd041', path: '/d041/:id', responder: noop })
        .get({ name: 'd042', path: '/d042/:id', responder: noop })
        .get({ name: 'd043', path: '/d043/:id', responder: noop })
        .get({ name: 'd044', path: '/d044/:id', responder: noop })
        .get({ name: 'd045', path: '/d045/:id', responder: noop })
        .get({ name: 'd046', path: '/d046/:id', responder: noop })
        .get({ name: 'd047', path: '/d047/:id', responder: noop })
        .get({ name: 'd048', path: '/d048/:id', responder: noop })
        .get({ name: 'd049', path: '/d049/:id', responder: noop })
        .get({ name: 'd050', path: '/d050/:id', responder: noop })
        .get({ name: 'd051', path: '/d051/:id', responder: noop })
        .get({ name: 'd052', path: '/d052/:id', responder: noop })
        .get({ name: 'd053', path: '/d053/:id', responder: noop })
        .get({ name: 'd054', path: '/d054/:id', responder: noop })
        .get({ name: 'd055', path: '/d055/:id', responder: noop })
        .get({ name: 'd056', path: '/d056/:id', responder: noop })
        .get({ name: 'd057', path: '/d057/:id', responder: noop })
        .get({ name: 'd058', path: '/d058/:id', responder: noop })
        .get({ name: 'd059', path: '/d059/:id', responder: noop })
        .get({ name: 'd060', path: '/d060/:id', responder: noop })
        .get({ name: 'd061', path: '/d061/:id', responder: noop })
        .get({ name: 'd062', path: '/d062/:id', responder: noop })
        .get({ name: 'd063', path: '/d063/:id', responder: noop })
        .get({ name: 'd064', path: '/d064/:id', responder: noop })
        .get({ name: 'd065', path: '/d065/:id', responder: noop })
        .get({ name: 'd066', path: '/d066/:id', responder: noop })
        .get({ name: 'd067', path: '/d067/:id', responder: noop })
        .get({ name: 'd068', path: '/d068/:id', responder: noop })
        .get({ name: 'd069', path: '/d069/:id', responder: noop })
        .get({ name: 'd070', path: '/d070/:id', responder: noop })
        .get({ name: 'd071', path: '/d071/:id', responder: noop })
        .get({ name: 'd072', path: '/d072/:id', responder: noop })
        .get({ name: 'd073', path: '/d073/:id', responder: noop })
        .get({ name: 'd074', path: '/d074/:id', responder: noop })
        .get({ name: 'd075', path: '/d075/:id', responder: noop })
        .get({ name: 'd076', path: '/d076/:id', responder: noop })
        .get({ name: 'd077', path: '/d077/:id', responder: noop })
        .get({ name: 'd078', path: '/d078/:id', responder: noop })
        .get({ name: 'd079', path: '/d079/:id', responder: noop })
        .get({ name: 'd080', path: '/d080/:id', responder: noop })
        .get({ name: 'd081', path: '/d081/:id', responder: noop })
        .get({ name: 'd082', path: '/d082/:id', responder: noop })
        .get({ name: 'd083', path: '/d083/:id', responder: noop })
        .get({ name: 'd084', path: '/d084/:id', responder: noop })
        .get({ name: 'd085', path: '/d085/:id', responder: noop })
        .get({ name: 'd086', path: '/d086/:id', responder: noop })
        .get({ name: 'd087', path: '/d087/:id', responder: noop })
        .get({ name: 'd088', path: '/d088/:id', responder: noop })
        .get({ name: 'd089', path: '/d089/:id', responder: noop })
        .get({ name: 'd090', path: '/d090/:id', responder: noop })
        .get({ name: 'd091', path: '/d091/:id', responder: noop })
        .get({ name: 'd092', path: '/d092/:id', responder: noop })
        .get({ name: 'd093', path: '/d093/:id', responder: noop })
        .get({ name: 'd094', path: '/d094/:id', responder: noop })
        .get({ name: 'd095', path: '/d095/:id', responder: noop })
        .get({ name: 'd096', path: '/d096/:id', responder: noop })
        .get({ name: 'd097', path: '/d097/:id', responder: noop })
        .get({ name: 'd098', path: '/d098/:id', responder: noop })
        .get({ name: 'd099', path: '/d099/:id', responder: noop })
        // @ts-expect-error route name already in use
        .get({ name: 'd000', path: '/unique', responder: noop })
        // @ts-expect-error identical dynamic shape
        .get({ path: '/d001/:id', responder: noop })
        // @ts-expect-error parameter name conflicts with an existing route
        .get({ path: '/d002/:uid/edit', responder: noop })
    );
