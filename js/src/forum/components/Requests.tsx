import app from 'flarum/forum/app';
import Component, { type ComponentAttrs } from 'flarum/common/Component';
import Button from 'flarum/common/components/Button';
import Link from 'flarum/common/components/Link';
import Avatar from 'flarum/common/components/Avatar';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Icon from 'flarum/common/components/Icon';
import username from 'flarum/common/helpers/username';
import type User from 'flarum/common/models/User';
import type { CallboardInterest, CallboardPost } from '../../common/models';
import { t, bridges, otherModule } from '../util';

interface Attrs extends ComponentAttrs {
  post: CallboardPost;
  interests: CallboardInterest[] | null;
  onchange: () => void;
}

/** Open a private message to a member (flarum/messages), the way its own "Send message" does. */
export function messageUser(user: User) {
  Promise.all([import('flarum/forum/components/ComposerBody'), otherModule('ext:flarum/messages/forum/components/MessageComposer')]).then(
    ([, composer]) =>
      app.composer.load(() => Promise.resolve(composer), { user: app.session.user, recipients: [user] }).then(() => app.composer.show())
  );
}

/**
 * Who is interested. The author sees every request with its note and answers
 * it; with the "public" setting on, everyone else sees the names and skills
 * (never the notes, which the server doesn't send them).
 */
export default class Requests extends Component<Attrs> {
  view() {
    const interests = this.attrs.interests;
    if (interests === null) return <LoadingIndicator size="small" />;

    const author = this.attrs.post.canEdit();
    const shown = author ? interests : interests.filter((i) => i.status() !== 'declined');
    if (!shown.length) return <p className="CallboardBox-empty">{t('requests.none')}</p>;

    return (
      <ul className="CallboardRequests">
        {shown.map((interest) => (
          <li className={`CallboardRequest CallboardRequest--${interest.status()}`}>
            <Link href={interest.user() ? app.route.user(interest.user()!) : '#'} className="CallboardRequest-avatar">
              <Avatar user={interest.user()} />
            </Link>
            <div className="CallboardRequest-body">
              <div className="CallboardRequest-who">
                <strong>{username(interest.user())}</strong>
                {interest.skill() ? <span className="CallboardRequest-skill"> · {interest.skill()}</span> : null}
                {author && interest.status() !== 'pending' ? (
                  <span className="CallboardRequest-status"> · {t(`requests.status.${interest.status()}`)}</span>
                ) : null}
                {interest.team() ? <span className="CallboardRequest-status"> · {t(`requests.team.${interest.team()}`)}</span> : null}
              </div>
              {interest.message() ? <p className="CallboardRequest-message">{interest.message()}</p> : null}
              {this.actions(interest)}
            </div>
          </li>
        ))}
      </ul>
    );
  }

  actions(interest: CallboardInterest) {
    const buttons = [];
    if (interest.canAnswer() && interest.status() === 'pending') {
      buttons.push(
        <Button className="Button Button--primary Button--small" onclick={() => this.answer(interest, 'accepted')}>
          {t('requests.accept')}
        </Button>,
        <Button className="Button Button--small" onclick={() => this.answer(interest, 'declined')}>
          {t('requests.decline')}
        </Button>
      );
    }
    const user = interest.user();
    if (
      this.attrs.post.canEdit() &&
      interest.status() === 'accepted' &&
      user &&
      bridges().messages &&
      app.session.user?.attribute('canSendAnyMessage')
    ) {
      buttons.push(
        <Button className="Button Button--small" icon="fas fa-envelope" onclick={() => messageUser(user)}>
          {t('requests.message')}
        </Button>
      );
    }
    return buttons.length ? <div className="CallboardRequest-actions">{buttons}</div> : null;
  }

  answer(interest: CallboardInterest, status: 'accepted' | 'declined') {
    interest.save({ status }).then(
      () => this.attrs.onchange(),
      () => {
        /* app.request already showed the alert */
      }
    );
  }
}

export function PrivateNote() {
  return (
    <p className="CallboardPrivate">
      <Icon name="fas fa-lock" /> {app.forum.attribute('callboardPublicInterest') ? t('requests.private_public') : t('requests.private')}
    </p>
  );
}
