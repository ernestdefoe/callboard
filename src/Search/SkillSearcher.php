<?php

namespace ErnestDefoe\Callboard\Search;

use ErnestDefoe\Callboard\Skill;
use Flarum\Search\Database\AbstractSearcher;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Builder;

/** Skills on at least one post anyone may see: a skill only hidden posts carry isn't suggested. */
class SkillSearcher extends AbstractSearcher
{
    /** @return Builder<Skill> */
    public function getQuery(User $actor): Builder
    {
        return Skill::query()->select('callboard_skills.*')->where('callboard_skills.use_count', '>', 0);
    }
}
