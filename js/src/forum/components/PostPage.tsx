import app from 'flarum/forum/app';
import type Mithril from 'mithril';
import Page, { type IPageAttrs } from 'flarum/common/components/Page';
import Button from 'flarum/common/components/Button';
import Link from 'flarum/common/components/Link';
import Icon from 'flarum/common/components/Icon';
import Avatar from 'flarum/common/components/Avatar';
import Select from 'flarum/common/components/Select';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import username from 'flarum/common/helpers/username';
import humanTime from 'flarum/common/helpers/humanTime';
import extractText from 'flarum/common/utils/extractText';
import type Model from 'flarum/common/Model';
import plainText from './text';
import Requests, { PrivateNote } from './Requests';
import InterestModal from './InterestModal';
import GarageModal from './GarageModal';
import { StatePill, PayTag, TypeLabel } from './NoteCard';
import { openPostForm } from './openers';
import type { CallboardInterest, CallboardPost } from '../../common/models';
import { t, bridges, otherModule } from '../util';

/**
 * /callboard/:id: one post. The main column is the note and its details, the
 * linked discussion and the Garage build it became; the side column is what the
 * viewer can do: say they're interested (or see their request), and for the
 * author, the status, the end date, the requests and the next steps.
 */
export default class PostPage extends Page {
  post!: CallboardPost | null;
  interests!: CallboardInterest[] | null;
  busy!: string | null;

  oninit(vnode: Mithril.Vnode<IPageAttrs, this>) {
    super.oninit(vnode);
    this.post = null;
    this.interests = null;
    this.busy = null;

    const id = String(m.route.param('id')).split('-')[0];
    app.store.find<CallboardPost>('callboard-posts', id).then(
      (post) => {
        this.post = post;
        app.setTitle(post.title());
        this.loadInterests();
        m.redraw();
      },
      () => {
        /* app.request already showed the error page */
      }
    );
  }

  /** The requests: the author and moderators always, everyone else only when the list is public. */
  loadInterests() {
    const post = this.post!;
    const sees = post.canEdit() || app.forum.attribute('callboardCanModerate') || app.forum.attribute('callboardPublicInterest');
    if (!sees || !post.interestCount()) {
      this.interests = [];
      return;
    }
    app.store.find<CallboardInterest[]>('callboard-interests', { filter: { post: post.id()! }, page: { limit: 50, total: 0 } }).then((list) => {
      this.interests = list;
      m.redraw();
    });
  }

  refresh() {
    app.store.find<CallboardPost>('callboard-posts', this.post!.id()!).then(() => {
      this.loadInterests();
      m.redraw();
    });
  }

  view() {
    const post = this.post;
    if (!post) return <div className="CallboardPostPage container">{<LoadingIndicator />}</div>;

    return (
      <div className="CallboardPostPage container">
        <nav className="CallboardPostPage-back">
          <Link href={app.route('callboard')}>
            <Icon name="fas fa-arrow-left" /> {t('post.back')}
          </Link>
        </nav>
        <div className="CallboardPostPage-grid">
          <main className="CallboardPostPage-main">
            {this.note(post)}
            <section className="CallboardPostPage-details">{plainText(post.details())}</section>
            {this.discussionCard(post)}
            {this.garageCard(post)}
          </main>
          <aside className="CallboardPostPage-side">
            {this.interestBox(post)}
            {post.canEdit() ? this.authorBox(post) : null}
            {this.requestsBox(post)}
            {post.canEdit() ? this.nextSteps(post) : null}
          </aside>
        </div>
      </div>
    );
  }

  note(post: CallboardPost) {
    const user = post.user();
    const end = post.expiresAt();

    return (
      <header className={`CallboardPostPage-note CallboardNote--${post.color()}`}>
        <div className="CallboardNote-top">
          <TypeLabel type={post.type()} />
          <PayTag post={post} />
          <StatePill state={post.state()} />
          {post.isHidden() ? <span className="CallboardState CallboardState--hidden">{t('state.hidden')}</span> : null}
        </div>
        <h1 className="CallboardPostPage-title">{post.title()}</h1>
        <p className="CallboardPostPage-summary">{post.summary()}</p>
        <div className="CallboardNote-meta">
          {user ? (
            <Link href={app.route.user(user)} className="CallboardPostPage-author">
              <Avatar user={user} /> {username(user)}
            </Link>
          ) : (
            username(user)
          )}
          <span>{humanTime(post.createdAt()!)}</span>
          {end ? <span>{t(post.active() ? 'post.ends' : 'post.ended', { date: end.toLocaleDateString() })}</span> : null}
        </div>
        {post.skills().length ? (
          <ul className="CallboardSkills">
            {post.skills().map((s) => (
              <li>
                <Link href={app.route('callboard', { skills: s.name })}>{s.name}</Link>
              </li>
            ))}
          </ul>
        ) : null}
      </header>
    );
  }

  discussionCard(post: CallboardPost) {
    const d = post.discussion();
    if (!d) return null;
    return (
      <Link className="CallboardLinkCard" href={app.route('discussion', { id: `${d.id}-${d.slug}` })}>
        <Icon name="far fa-comments" />
        <span className="CallboardLinkCard-text">
          <strong>{t('post.discussion')}</strong>
          <small>{t('post.replies', { count: Math.max(d.commentCount - 1, 0) })}</small>
        </span>
        <Icon name="fas fa-chevron-right" />
      </Link>
    );
  }

  garageCard(post: CallboardPost) {
    const g = post.garage();
    if (!g) return null;
    return (
      <Link className="CallboardLinkCard CallboardLinkCard--garage" href={app.route('garage.build', { id: `${g.id}-${g.slug}` })}>
        <Icon name="fas fa-warehouse" />
        <span className="CallboardLinkCard-text">
          <strong>{t('post.garage', { title: g.title })}</strong>
          <small>{g.published ? t('post.garage_published') : t('post.garage_draft')}</small>
        </span>
        <Icon name="fas fa-chevron-right" />
      </Link>
    );
  }

  interestBox(post: CallboardPost) {
    const mine = post.viewerInterest();
    const count = <p className="CallboardBox-count">{t('note.interested', { count: post.interestCount() })}</p>;

    if (post.canEdit()) return null;
    if (mine) {
      return (
        <div className="CallboardBox">
          <p className={`CallboardMine CallboardMine--${mine.status}`}>{t(`post.mine.${mine.status}`)}</p>
          {mine.status === 'pending' ? (
            <Button className="Button Button--block" loading={this.busy === 'withdraw'} onclick={() => this.withdraw(mine.id)}>
              {t('post.withdraw')}
            </Button>
          ) : null}
          {count}
        </div>
      );
    }
    if (!app.session.user) {
      return (
        <div className="CallboardBox">
          <Button
            className="Button Button--primary Button--block"
            icon="fas fa-hand"
            onclick={() => app.modal.show(() => import('flarum/forum/components/LogInModal'))}
          >
            {t('post.interested')}
          </Button>
          {count}
        </div>
      );
    }
    return (
      <div className="CallboardBox">
        {post.canRequest() ? (
          <Button
            className="Button Button--primary Button--block"
            icon="fas fa-hand"
            onclick={() => app.modal.show(InterestModal, { post, onsent: () => this.refresh() })}
          >
            {t('post.interested')}
          </Button>
        ) : (
          <p className="CallboardBox-empty">{post.active() ? t('post.cannot_request') : t('post.not_open')}</p>
        )}
        {count}
      </div>
    );
  }

  authorBox(post: CallboardPost) {
    const statuses = Object.fromEntries(['open', 'discussing', 'filled', 'closed'].map((s) => [s, extractText(t(`state.${s}`))]));
    const days = app.forum.attribute<number>('callboardDefaultDays');

    return (
      <div className="CallboardBox">
        <h2 className="CallboardBox-title">{t('post.yours')}</h2>
        <div className="Form-group">
          <label for="cb-status">{t('post.status')}</label>
          <Select id="cb-status" value={post.status()} options={statuses} onchange={(status: string) => this.save({ status }, 'status')} />
        </div>
        <div className="CallboardBox-buttons">
          <Button
            className="Button"
            icon="fas fa-rotate"
            loading={this.busy === 'renew'}
            onclick={() => this.save({ endsIn: days, status: post.active() ? post.status() : 'open' }, 'renew')}
          >
            {t('post.renew')}
          </Button>
          <Button className="Button" icon="fas fa-pencil" onclick={() => openPostForm(post)}>
            {t('post.edit')}
          </Button>
          {post.canHide() ? (
            <Button
              className="Button"
              icon={post.isHidden() ? 'far fa-eye' : 'far fa-eye-slash'}
              onclick={() => this.save({ isHidden: !post.isHidden() }, 'hide')}
            >
              {post.isHidden() ? t('post.unhide') : t('post.hide')}
            </Button>
          ) : null}
          {post.canDelete() ? (
            <Button className="Button Button--danger" icon="far fa-trash-can" onclick={() => this.remove()}>
              {t('post.delete')}
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  requestsBox(post: CallboardPost) {
    const author = post.canEdit() || app.forum.attribute('callboardCanModerate');
    if (!author && !app.forum.attribute('callboardPublicInterest')) return null;
    if (!author && !post.interestCount()) return null;

    return (
      <div className="CallboardBox" id="requests">
        <h2 className="CallboardBox-title">{author ? t('requests.title_author') : t('requests.title_public')}</h2>
        <Requests post={post} interests={this.interests} onchange={() => this.refresh()} />
        {author ? <PrivateNote /> : null}
      </div>
    );
  }

  nextSteps(post: CallboardPost) {
    const b = bridges();
    const d = post.discussion();
    const g = post.garage();
    const accepted = (this.interests || []).filter((i) => i.status() === 'accepted' && !i.team());
    const steps = [];

    if (!d && post.canStartDiscussion()) {
      steps.push(
        <Button
          className="Button Button--link"
          icon="far fa-comments"
          loading={this.busy === 'discussion'}
          onclick={() => this.save({ startDiscussion: true }, 'discussion')}
        >
          {t('steps.discussion')}
        </Button>
      );
    }
    if (b.corkboard && d) {
      steps.push(
        <Button className="Button Button--link" icon="fas fa-table-columns" onclick={() => this.addToBoard(d.id)}>
          {t('steps.corkboard')}
        </Button>
      );
    }
    if (b.garage && !g && app.forum.attribute('garageCanCreate')) {
      steps.push(
        <Button className="Button Button--link" icon="fas fa-warehouse" onclick={() => app.modal.show(GarageModal, { post })}>
          {t('steps.garage')}
        </Button>
      );
    }
    if (g && g.published && accepted.length) {
      steps.push(
        <Button className="Button Button--link" icon="fas fa-user-plus" loading={this.busy === 'invite'} onclick={() => this.invite(g.id, accepted)}>
          {t('steps.invite', { count: accepted.length })}
        </Button>
      );
    }
    if (!steps.length) return null;

    return (
      <div className="CallboardBox">
        <h2 className="CallboardBox-title">{t('steps.title')}</h2>
        <div className="CallboardSteps">{steps}</div>
        {g && !g.published && accepted.length ? <p className="helpText">{t('steps.invite_after_publish')}</p> : null}
      </div>
    );
  }

  save(data: Record<string, unknown>, busy: string) {
    this.busy = busy;
    this.post!.save(data)
      .then(() => this.refresh())
      .catch(() => {
        /* app.request already showed the alert */
      })
      .finally(() => {
        this.busy = null;
        m.redraw();
      });
  }

  withdraw(id: number) {
    const interest =
      app.store.getById<CallboardInterest>('callboard-interests', String(id)) ||
      app.store.createRecord<CallboardInterest>('callboard-interests', { id: String(id), attributes: {} } as any);
    this.busy = 'withdraw';
    interest
      .delete()
      .then(() => this.refresh())
      .catch(() => {
        /* app.request already showed the alert */
      })
      .finally(() => {
        this.busy = null;
        m.redraw();
      });
  }

  remove() {
    if (!confirm(extractText(t('post.delete_confirm')))) return;
    this.post!.delete().then(
      () => m.route.set(app.route('callboard')),
      () => {
        /* app.request already showed the alert */
      }
    );
  }

  /** Corkboard's own "Add to a board" window, with this post's discussion. */
  addToBoard(discussionId: number) {
    Promise.all([app.store.find('discussions', String(discussionId)), otherModule('ext:ernestdefoe/corkboard/forum/components/index')]).then(
      ([discussion, corkboard]) => app.modal.show(corkboard.AddToBoardModal, { discussion }),
      () => {
        /* app.request already showed the alert */
      }
    );
  }

  /**
   * The accepted members become pending invites to the build's team, through Garage's own API
   * (its limits and its invite notification apply), one at a time so a refusal names who.
   */
  async invite(buildId: number, accepted: CallboardInterest[]) {
    const build =
      app.store.getById<Model>('garage-builds', String(buildId)) ||
      app.store.createRecord<Model>('garage-builds', { id: String(buildId), attributes: {} } as any);
    this.busy = 'invite';
    for (const interest of accepted) {
      const role = interest.skill();
      try {
        await app.store.createRecord<Model>('garage-members').save({ role: role || null, relationships: { user: interest.user(), build } });
      } catch {
        /* app.request already showed Garage's reason for this member */
      }
    }
    this.busy = null;
    this.refresh();
  }
}
