<?php

namespace ErnestDefoe\Callboard;

use Flarum\User\User;

/** Whether a member could start a post's discussion now: allowed to, and a tag is set when the forum needs one. */
class DiscussionRules
{
    public function __construct(private readonly Features $features, private readonly Settings $settings)
    {
    }

    public function possible(User $actor): bool
    {
        return $actor->can('startDiscussion')
            && (! $this->features->tags || $this->settings->discussionTag() !== null || $actor->hasPermission('bypassTagCounts'));
    }
}
