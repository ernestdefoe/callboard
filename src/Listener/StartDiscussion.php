<?php

namespace ErnestDefoe\Callboard\Listener;

use ErnestDefoe\Callboard\Discussions;
use ErnestDefoe\Callboard\Event\DiscussionWanted;

class StartDiscussion
{
    public function __construct(private readonly Discussions $discussions)
    {
    }

    public function handle(DiscussionWanted $event): void
    {
        $this->discussions->start($event->post, $event->actor, $event->request);
    }
}
