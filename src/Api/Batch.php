<?php

namespace ErnestDefoe\Callboard\Api;

use Closure;
use Flarum\Api\Context;
use Psr\Http\Message\ServerRequestInterface;
use WeakMap;

/**
 * Values that need a query, loaded once for every post on the page: each getter
 * queues its id and returns a deferred value; the first one resolved runs the
 * loader with every queued id. 🚨 The map is STATIC and keyed by the request:
 * user fields, resources and endpoints each get their own instance, and must
 * share one batch.
 */
final class Batch
{
    /** @var WeakMap<ServerRequestInterface, array<string, array{queued: array<int, true>, values: array<int, mixed>}>> */
    private static WeakMap $byRequest;

    public function __construct()
    {
        self::$byRequest ??= new WeakMap();
    }

    /**
     * @param Closure(list<int>): array<int, mixed> $loader the values found, by id
     */
    public function defer(Context $context, string $kind, int $id, Closure $loader, mixed $missing = null): Closure
    {
        $request = $context->request;
        $state = self::$byRequest[$request] ?? [];
        $state[$kind] ??= ['queued' => [], 'values' => []];
        if (! array_key_exists($id, $state[$kind]['values'])) {
            $state[$kind]['queued'][$id] = true;
        }
        self::$byRequest[$request] = $state;

        return function () use ($request, $kind, $id, $loader, $missing) {
            $state = self::$byRequest[$request];
            $ids = array_keys($state[$kind]['queued']);
            if ($ids) {
                $found = $loader($ids);
                foreach ($ids as $queued) {
                    $state[$kind]['values'][$queued] = $found[$queued] ?? $missing;
                }
                $state[$kind]['queued'] = [];
                self::$byRequest[$request] = $state;
            }

            return $state[$kind]['values'][$id] ?? $missing;
        };
    }

    /** After a write: what this request answers for the id from now on. */
    public function set(Context $context, string $kind, int $id, mixed $value): void
    {
        $state = self::$byRequest[$context->request] ?? [];
        $state[$kind] ??= ['queued' => [], 'values' => []];
        $state[$kind]['values'][$id] = $value;
        unset($state[$kind]['queued'][$id]);
        self::$byRequest[$context->request] = $state;
    }
}
