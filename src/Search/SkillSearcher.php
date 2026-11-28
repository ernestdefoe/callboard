<?php

namespace ErnestDefoe\Callboard\Search;

use ErnestDefoe\Callboard\Skill;
use Flarum\Search\Database\AbstractSearcher;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Builder;

/** Every skill is in use: one no post carries is removed (Counts::skills). */
class SkillSearcher extends AbstractSearcher
{
    /** @return Builder<Skill> */
    public function getQuery(User $actor): Builder
    {
        return Skill::query()->select('callboard_skills.*');
    }
}
