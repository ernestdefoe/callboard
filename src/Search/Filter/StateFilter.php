<?php

namespace ErnestDefoe\Callboard\Search\Filter;

use Carbon\Carbon;
use ErnestDefoe\Callboard\Post;
use Flarum\Search\Database\DatabaseSearchState;
use Flarum\Search\SearchState;
use Illuminate\Database\Eloquent\Builder;

/**
 * `filter[state]=active` (open or in discussion, not past its end: the board's
 * default), `ended` (filled, closed or past its end), or one status: `open`,
 * `discussing` (both only while not past the end), `filled`, `closed`, `expired`.
 */
class StateFilter extends ListFilter
{
    public const STATES = ['active', 'ended', 'open', 'discussing', 'filled', 'closed', 'expired'];

    public function getFilterKey(): string
    {
        return 'state';
    }

    public function filter(SearchState $state, string|array $value, bool $negate): void
    {
        /** @var DatabaseSearchState $state */
        $keys = $this->keys($value, self::STATES, 1);
        if (! $keys) {
            return;
        }

        $state->getQuery()->where(fn (Builder $q) => $this->apply($q, $keys[0]), null, null, $negate ? 'and not' : 'and');
    }

    /** @param Builder<Post> $q */
    private function apply(Builder $q, string $key): void
    {
        $now = Carbon::now();
        $running = fn (Builder $q) => $q->whereNull('callboard_posts.expires_at')->orWhere('callboard_posts.expires_at', '>', $now);

        match ($key) {
            'active' => $q->whereIn('callboard_posts.status', Post::ACTIVE)->where($running),
            'ended' => $q->whereNotIn('callboard_posts.status', Post::ACTIVE)->orWhere('callboard_posts.expires_at', '<=', $now),
            'open', 'discussing' => $q->where('callboard_posts.status', $key)->where($running),
            'expired' => $q->whereIn('callboard_posts.status', Post::ACTIVE)->where('callboard_posts.expires_at', '<=', $now),
            default => $q->where('callboard_posts.status', $key),
        };
    }
}
