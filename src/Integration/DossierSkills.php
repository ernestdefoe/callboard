<?php

namespace ErnestDefoe\Callboard\Integration;

use Illuminate\Database\ConnectionInterface;
use Illuminate\Support\Str;

/**
 * Dossier's approved skill catalogue, read (never written): the names whose
 * slug starts with what was typed, an index lookup on Dossier's unique slug.
 */
class DossierSkills extends SkillSuggestions
{
    public function __construct(private readonly ConnectionInterface $db)
    {
    }

    public function matching(string $prefix, int $limit): array
    {
        $slug = Str::slug($prefix);
        if ($slug === '') {
            return [];
        }

        return $this->db->table('dossier_skills')
            ->where('approved', true)
            ->where('slug', 'like', addcslashes($slug, '%_\\').'%')
            ->orderBy('name')
            ->limit($limit)
            ->pluck('name')
            ->map(fn ($name) => (string) $name)
            ->all();
    }
}
