import Image from 'next/image';
import Link from 'next/link';
import { Clock, Footprints, MapPin } from 'lucide-react';
import { data } from '@/lib/data';
import { cityArt } from '@/components/BraboHero';

export default async function GuidesPage() {
  const guides = await data.getGuides();

  return (
    <div className="min-h-screen bg-background">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="text-4xl font-heading font-bold mb-2" style={{ color: '#4C3A7A' }}>
          City guides
        </h1>
        <p className="text-muted-foreground mb-10">Our favourite spots in each city, plus a walk to tie them together.</p>
        {guides.length === 0 ? (
          <p className="text-muted-foreground italic">The first city guide is on its way.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {guides.map((g) => {
              const soon = g.status === 'coming_soon';
              const Art = cityArt[g.slug];
              const card = (
                <article className={`bg-card rounded-lg border border-border overflow-hidden shadow-sm h-full transition-all duration-300 ${soon ? 'opacity-60' : 'hover:shadow-lg hover:-translate-y-1'}`}>
                  <div className="aspect-[4/3] relative" style={{ backgroundColor: Art ? '#EAF4F3' : '#4C3A7A' }}>
                    {Art ? (
                      <Art className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice" />
                    ) : (
                      g.coverImage && <Image src={g.coverImage.url} alt={g.coverImage.alt || g.title} fill className="object-cover" unoptimized />
                    )}
                    {soon && (
                      <span className="absolute top-4 right-4 bg-orange-500 text-white px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
                        <Clock size={12} />
                        Coming Soon
                      </span>
                    )}
                  </div>
                  <div className="p-6 space-y-2">
                    <h2 className="font-heading font-bold text-xl text-card-foreground">{g.title}</h2>
                    {g.country && (
                      <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="w-4 h-4" />
                        {g.country.name}
                      </p>
                    )}
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Footprints className="w-4 h-4" />
                      {[g.walk.distance, `${g.stops.length} stops`].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </article>
              );
              return soon ? (
                <div key={g.slug}>{card}</div>
              ) : (
                // The <article> inside hides its text from the link's accessible name, so name it explicitly.
                <Link key={g.slug} href={`/guides/${g.slug}`} aria-label={`${g.title} city guide`}>
                  {card}
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
