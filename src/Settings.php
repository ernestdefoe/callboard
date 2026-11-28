<?php

namespace ErnestDefoe\Callboard;

use Flarum\Settings\SettingsRepositoryInterface;

/**
 * Callboard's permissions and settings, read with their defaults in one place.
 * Defaults are registered in extend.php (string literals: it runs while Flarum boots).
 */
final class Settings
{
    public const VIEW = 'ernestdefoe-callboard.view';

    public const POST = 'ernestdefoe-callboard.post';

    public const REQUEST = 'ernestdefoe-callboard.request';

    public const MODERATE = 'ernestdefoe-callboard.moderate';

    public function __construct(private readonly SettingsRepositoryInterface $settings)
    {
    }

    /** @return list<string> The types members may post, in order. */
    public function types(): array
    {
        return array_values(array_filter(Post::TYPES, fn (string $type) => (bool) $this->settings->get("ernestdefoe-callboard.type_$type")));
    }

    /** Days a new post runs for when the author doesn't choose (0: no end). */
    public function defaultDays(): int
    {
        return max(0, (int) $this->settings->get('ernestdefoe-callboard.default_days'));
    }

    /** The longest a post may run, in days (0: no limit). */
    public function maxDays(): int
    {
        return max(0, (int) $this->settings->get('ernestdefoe-callboard.max_days'));
    }

    /** Open posts a member may have at once (0: no limit). */
    public function maxActive(): int
    {
        return max(0, (int) $this->settings->get('ernestdefoe-callboard.max_active'));
    }

    /** Everyone who sees a post sees who is interested (never their messages). Off: only the author. */
    public function publicInterest(): bool
    {
        return (bool) $this->settings->get('ernestdefoe-callboard.public_interest');
    }

    /** 'always': every new post gets its discussion; 'click': the author starts it. */
    public function discussionMode(): string
    {
        return $this->settings->get('ernestdefoe-callboard.discussion_mode') === 'always' ? 'always' : 'click';
    }

    /** The tag linked discussions are started in, when flarum/tags is enabled. */
    public function discussionTag(): ?int
    {
        // Stored as the admin select's key, "t12" (numeric keys would be re-sorted there).
        $id = (int) preg_replace('/\D/', '', (string) $this->settings->get('ernestdefoe-callboard.discussion_tag'));

        return $id > 0 ? $id : null;
    }
}
