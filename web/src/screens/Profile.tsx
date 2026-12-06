import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../ui/Shell';
import { Icon } from '../ui/icons';
import { useI18n } from '../i18n';
import { Toast } from '../ui/Toast';

/* 07 · 20 — الملف الشخصي. الغلاف والإحصاء والتابات والمنشورات بأرقام الموكاب المعتمد.
   موكاب 20 كان بيعرض أرقام مختلفة عن موكاب 07 (18/246/132 والمستوى A2)، فاتوحّدت على أرقام موكاب 07.
   كل زرار بيعمل حاجة: إعجاب، حفظ، مشاركة، تعليق، وقائمة «...» بتنسخ رابط الملف. */

type Post = { id: string; name: string; time: string; body: string; word: string; wordLabel: string; wordsChip: string; image: string | null; likes: string; comments: string; shares: string };

export function Profile() {
  const { t } = useI18n();
  const p = t.profile;
  const nav = useNavigate();
  const [toast, setToast] = useState('');
  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 2000);
  };
  const [tab, setTab] = useState<'posts' | 'achievements' | 'stories'>('posts');
  const [menu, setMenu] = useState(false);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [commentOn, setCommentOn] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [extra, setExtra] = useState<Record<string, string[]>>({});

  const posts: Post[] = p.posts.map((x) => ({ ...x }));

  const copyLink = () => {
    const url = window.location.origin + '/profile';
    if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => undefined);
    setMenu(false);
    say(p.menu.copied);
  };

  const share = (id: string) => {
    const url = window.location.origin + '/profile#' + id;
    if (navigator.share) navigator.share({ url }).catch(() => undefined);
    else if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => undefined);
    say(p.menu.shared);
  };

  return (
    <Shell path="/profile">
      <div className="flex flex-col gap-3">
        <header className="flex items-start justify-between gap-2 pt-1">
          <h1 className="m-0 text-title font-bold text-ink">{p.title}</h1>
          <span className="mt-1.5 flex-none text-[10px] font-semibold uppercase tracking-[0.18em] text-goldBright">{p.eyebrow}</span>
        </header>

        <section className="card overflow-hidden p-0">
          <div className="relative">
            <img src="/images/story-2.jpg" alt="" className="h-[150px] w-full object-cover lg:h-[210px]" />
            <span className="absolute -bottom-7 end-4 grid h-16 w-16 place-items-center rounded-full border-2 border-gold bg-bg text-[22px] font-bold text-goldBright lg:h-20 lg:w-20">
              {p.avatar}
            </span>
          </div>

          <div className="flex flex-col gap-2 px-3.5 pb-3.5 pt-9 lg:pt-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-gold/45 px-2 py-0.5 text-[9.5px] font-bold text-goldBright">{p.plus}</span>
                <b className="text-[15px] font-bold text-ink">{p.name}</b>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={menu}
                    onClick={() => setMenu((v) => !v)}
                    aria-label={p.menu.share}
                    className="grid h-8 w-8 place-items-center rounded-[9px] border border-line bg-surface2 text-ink2"
                  >
                    <Icon name="dots" size={14} />
                  </button>
                  {menu ? (
                    <div className="absolute end-0 top-9 z-30 w-44 rounded-[10px] border border-line bg-surface2 p-1 shadow-pop">
                      <button type="button" onClick={copyLink} className="block w-full rounded-[7px] px-2 py-1.5 text-start text-[11.5px] text-ink">
                        {p.menu.copy}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMenu(false); share('me'); }}
                        className="block w-full rounded-[7px] px-2 py-1.5 text-start text-[11.5px] text-ink"
                      >
                        {p.menu.share}
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <span className="text-[10.5px] text-ink3">{p.handle}</span>
            <p className="m-0 text-[11.5px] leading-[1.9] text-ink2">{p.bio}</p>

            <div className="mt-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => nav('/profile/settings')}
                className="h-10 flex-1 rounded-[10px] bg-goldgrad text-sm2 font-bold text-goldInk shadow-goldBtn"
              >
                {p.edit}
              </button>
              <button
                type="button"
                onClick={() => nav('/profile/settings')}
                aria-label={p.edit}
                className="grid h-10 w-10 flex-none place-items-center rounded-[10px] border border-line bg-surface2 text-ink2"
              >
                <Icon name="settings" size={15} />
              </button>
            </div>

            <div className="mt-1 grid grid-cols-4 gap-2">
              {p.stats.map((s) => (
                <div key={s.id} className="flex flex-col items-center gap-0.5 rounded-[9px] border border-line bg-surface2 py-2">
                  <b className="text-[14px] font-bold leading-none text-ink">{s.value}</b>
                  <span className="text-[9.5px] text-ink3">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="flex gap-1.5 rounded-full border border-line bg-surface2 p-1">
          {(['posts', 'achievements', 'stories'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={tab === k}
              onClick={() => setTab(k)}
              className={
                'h-8 flex-1 rounded-full text-[11.5px] font-semibold ' +
                (tab === k ? 'bg-goldgrad text-goldInk' : 'text-ink2')
              }
            >
              {(p.tabs as Record<string, string>)[k]}
            </button>
          ))}
        </div>

        {tab === 'posts' ? (
          <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
            {posts.map((post) => {
              const isLiked = liked[post.id] ?? false;
              const isSaved = saved[post.id] ?? false;
              const list = extra[post.id] ?? [];
              return (
                <article key={post.id} className="card flex flex-col gap-2 p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 flex-none place-items-center rounded-full border border-gold/45 bg-surface2 text-[11px] font-bold text-goldBright">
                      {p.avatar}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[12px] font-bold text-ink">{post.name}</b>
                      <span className="block text-[9.5px] text-ink3">{post.time}</span>
                    </span>
                  </div>

                  <p className="m-0 text-[11.5px] leading-[1.9] text-ink2">{post.body}</p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[9.5px] text-ink3">{post.wordsChip}</span>
                    <button
                      type="button"
                      onClick={() => say(post.wordLabel)}
                      className="rounded-full border border-gold/45 px-2 py-0.5 text-[10px] font-semibold text-goldBright"
                    >
                      {post.word} · {post.wordLabel}
                    </button>
                  </div>

                  {post.image ? <img src={post.image} alt="" className="h-36 w-full rounded-[9px] object-cover" /> : null}

                  {list.length > 0 ? (
                    <ul className="m-0 flex list-none flex-col gap-1 border-t border-line pt-2 text-[10.5px] text-ink2">
                      {list.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  ) : null}

                  {commentOn === post.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder={p.commentPh}
                        aria-label={p.commentPh}
                        className="h-8 min-w-0 flex-1 rounded-[8px] border border-gold/45 bg-surface2 px-2 text-[11.5px] text-ink outline-none placeholder:text-ink3"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!draft.trim()) return;
                          setExtra((x) => ({ ...x, [post.id]: [...(x[post.id] ?? []), draft.trim()] }));
                          setDraft('');
                          setCommentOn(null);
                        }}
                        className="h-8 flex-none rounded-[8px] bg-goldgrad px-2.5 text-[10.5px] font-bold text-goldInk"
                      >
                        {p.send}
                      </button>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between border-t border-line pt-2 text-[10.5px] text-ink3">
                    <button
                      type="button"
                      aria-pressed={isLiked}
                      onClick={() => setLiked((v) => ({ ...v, [post.id]: !isLiked }))}
                      className={'flex items-center gap-1 ' + (isLiked ? 'text-goldBright' : '')}
                    >
                      <Icon name="heart" size={13} />
                      {Number(post.likes) + (isLiked ? 1 : 0)}
                    </button>
                    <button type="button" onClick={() => setCommentOn(commentOn === post.id ? null : post.id)} className="flex items-center gap-1">
                      <Icon name="comment" size={13} />
                      {Number(post.comments) + list.length}
                    </button>
                    <button type="button" onClick={() => share(post.id)} className="flex items-center gap-1">
                      <Icon name="share" size={13} />
                      {post.shares}
                    </button>
                    <button
                      type="button"
                      aria-pressed={isSaved}
                      onClick={() => { setSaved((v) => ({ ...v, [post.id]: !isSaved })); if (!isSaved) say(p.saved); }}
                      className={'flex items-center gap-1 ' + (isSaved ? 'text-goldBright' : '')}
                    >
                      <Icon name="bookmark" size={13} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}

        {tab === 'achievements' ? (
          <section className="card flex flex-col gap-2 p-3.5">
            <h2 className="m-0 text-sm2 font-bold text-ink">{p.ach.title}</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {p.ach.items.map((a) => (
                <li key={a.id} className="flex items-center gap-2 border-b border-line pb-2 last:border-0 last:pb-0">
                  <span className="grid h-8 w-8 flex-none place-items-center rounded-full border border-gold/45 bg-surface2 text-goldBright">
                    <Icon name="star" size={14} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[12px] font-bold text-ink">{a.title}</b>
                    <span className="block text-[9.5px] text-ink3">{a.sub}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {tab === 'stories' ? (
          <section className="card flex flex-col items-center gap-1 p-6">
            <h2 className="m-0 text-sm2 font-bold text-ink">{p.stories.title}</h2>
            <p className="m-0 text-meta text-ink3">{p.stories.empty}</p>
          </section>
        ) : null}
      </div>
      {toast ? <Toast text={toast} /> : null}
    </Shell>
  );
}
