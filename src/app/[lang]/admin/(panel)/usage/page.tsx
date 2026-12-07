import { Coins, MessageCircle, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { recentDayKeys, usageSeries, sinceDays } from "@/lib/admin-data";

export default async function AdminUsagePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const dict = await getDictionary(lang as Locale);
  const since30 = sinceDays(30);

  const [series, byModel, bySource, providers, keyRows] = await Promise.all([
    usageSeries(since30),
    prisma.aiUsage.groupBy({
      by: ["providerCode", "modelName"],
      where: { createdAt: { gte: since30 } },
      _sum: { promptTokens: true, completionTokens: true },
      orderBy: { _sum: { promptTokens: "desc" } },
    }),
    prisma.aiUsage.groupBy({
      by: ["source"],
      where: { createdAt: { gte: since30 } },
      _sum: { promptTokens: true, completionTokens: true },
    }),
    prisma.modelProvider.findMany({
      select: { code: true, name: true, defaultModel: true },
      orderBy: { code: "asc" },
    }),
    prisma.userApiKey.groupBy({ by: ["providerCode", "isActive"], _count: { _all: true } }),
  ]);

  const prompt30 = series.reduce((sum, point) => sum + point.prompt, 0);
  const completion30 = series.reduce((sum, point) => sum + point.completion, 0);
  const total30 = prompt30 + completion30;

  const byDay = new Map(series.map((point) => [point.day, point]));
  const days = recentDayKeys(30);
  const peak = Math.max(
    1,
    ...days.map((day) => {
      const point = byDay.get(day);
      return (point?.prompt ?? 0) + (point?.completion ?? 0);
    }),
  );

  const keys = new Map<string, { total: number; active: number }>();
  for (const row of keyRows) {
    const slot = keys.get(row.providerCode) ?? { total: 0, active: 0 };
    slot.total += row._count._all;
    if (row.isActive) slot.active += row._count._all;
    keys.set(row.providerCode, slot);
  }

  const stats = [
    { key: "prompt", label: dict.admin.prompt, value: prompt30, icon: MessageCircle, tone: "primary" },
    { key: "completion", label: dict.admin.completion, value: completion30, icon: Sparkles, tone: "primary" },
    { key: "total", label: dict.admin.colTokens, value: total30, icon: Coins, tone: "primary" },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold">{dict.admin.usage}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{dict.admin.usageNote}</p>
      </header>

      <section className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.key} className={`admin-stat admin-tone-${stat.tone}`}>
              <span className="admin-stat-icon">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="admin-stat-label block">{stat.label}</span>
                <span className="admin-stat-value block">{stat.value.toLocaleString(lang)}</span>
              </span>
            </div>
          );
        })}
      </section>

      <section className="admin-card p-4" aria-label={dict.admin.usage30}>
        <h2 className="text-sm font-medium">{dict.admin.usage30}</h2>
        <div className="admin-chart admin-chart-dense">
          {days.map((day, index) => {
            const point = byDay.get(day);
            const prompt = point?.prompt ?? 0;
            const completion = point?.completion ?? 0;
            const total = prompt + completion;
            const height = total === 0 ? 0 : Math.max(3, Math.round((total / peak) * 100));
            const promptShare = total === 0 ? 0 : Math.round((prompt / total) * 100);
            return (
              <div
                key={day}
                className="admin-chart-col"
                data-tip={`${day}: ${total.toLocaleString(lang)}`}
                role="img"
                tabIndex={0}
                aria-label={`${day}: ${total.toLocaleString(lang)}`}
              >
                {total > 0 ? (
                  <div className="admin-chart-bar" style={{ height: `${height}%` }} aria-hidden="true">
                    <span
                      className="admin-chart-seg-completion"
                      style={{ height: `${100 - promptShare}%` }}
                    />
                    <span className="admin-chart-seg-prompt" style={{ height: `${promptShare}%` }} />
                  </div>
                ) : (
                  <div className="admin-chart-bar bg-muted" style={{ height: "2px" }} aria-hidden="true" />
                )}
                <span className="admin-chart-label">
                  {index % 5 === 0 || index === days.length - 1 ? day.slice(8) : ""}
                </span>
              </div>
            );
          })}
        </div>
        <div className="admin-chart-legend">
          <span className="admin-chart-key">{dict.admin.prompt}</span>
          <span className="admin-chart-key admin-chart-key-completion">{dict.admin.completion}</span>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="admin-card overflow-x-auto" aria-label={dict.admin.byModel}>
          <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.byModel}</h2>
          <table className="admin-table">
            <thead>
              <tr>
                <th>{dict.admin.colProvider}</th>
                <th>{dict.admin.colModel}</th>
                <th>{dict.admin.prompt}</th>
                <th>{dict.admin.completion}</th>
              </tr>
            </thead>
            <tbody>
              {byModel.map((row) => (
                <tr key={`${row.providerCode ?? dict.admin.noValue}/${row.modelName ?? dict.admin.noValue}`}>
                  <td>{row.providerCode ?? dict.admin.noValue}</td>
                  <td className="max-w-56 truncate">{row.modelName ?? dict.admin.noValue}</td>
                  <td className="tabular-nums">{(row._sum.promptTokens ?? 0).toLocaleString(lang)}</td>
                  <td className="tabular-nums">{(row._sum.completionTokens ?? 0).toLocaleString(lang)}</td>
                </tr>
              ))}
              {byModel.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-muted-foreground">
                    {dict.admin.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="admin-card overflow-x-auto" aria-label={dict.admin.bySource}>
          <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.bySource}</h2>
          <table className="admin-table">
            <thead>
              <tr>
                <th>{dict.admin.colSource}</th>
                <th>{dict.admin.prompt}</th>
                <th>{dict.admin.completion}</th>
                <th>{dict.admin.colTokens}</th>
              </tr>
            </thead>
            <tbody>
              {bySource.map((row) => (
                <tr key={row.source}>
                  <td className="font-mono text-[11px]">{row.source}</td>
                  <td className="tabular-nums">{(row._sum.promptTokens ?? 0).toLocaleString(lang)}</td>
                  <td className="tabular-nums">{(row._sum.completionTokens ?? 0).toLocaleString(lang)}</td>
                  <td className="tabular-nums">
                    {((row._sum.promptTokens ?? 0) + (row._sum.completionTokens ?? 0)).toLocaleString(lang)}
                  </td>
                </tr>
              ))}
              {bySource.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-muted-foreground">
                    {dict.admin.noData}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      </div>

      <section className="admin-card overflow-x-auto" aria-label={dict.admin.providers}>
        <h2 className="px-4 py-3 text-sm font-medium">{dict.admin.providers}</h2>
        <table className="admin-table">
          <thead>
            <tr>
              <th>{dict.admin.colProvider}</th>
              <th>{dict.admin.colDefaultModel}</th>
              <th>{dict.admin.colKeys}</th>
            </tr>
          </thead>
          <tbody>
            {providers.map((provider) => {
              const slot = keys.get(provider.code);
              return (
                <tr key={provider.code}>
                  <td className="font-medium">{provider.name}</td>
                  <td className="max-w-64 truncate text-muted-foreground">{provider.defaultModel ?? dict.admin.noValue}</td>
                  <td className="whitespace-nowrap tabular-nums">
                    {slot ? `${slot.active}/${slot.total} ${dict.admin.activeKeys}` : dict.admin.noValue}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
