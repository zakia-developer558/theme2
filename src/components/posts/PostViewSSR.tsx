'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import FormattedDate from './FormattedDate';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  NavigationMenu,
  NavigationMenuList,
  NavigationMenuItem
} from '../ui/navigation-menu';
import { useAuth } from '../../lib/auth';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { LazyImage } from '../ui/LazyImage';
import { AdPlaceholder } from '../ui/AdPlaceholder';
import * as cheerio from 'cheerio';
import PostContent from './PostContent';
import Footer from '@/components/ui/footer2';

interface PostViewSSRProps {
  initialData: {
    post: any;
    posts: any[];
    categories: any[];
  };
}

// Helper functions
function extractFirstImage(html?: string | null): string | null {
  if (!html) return null;
  const match = html.match(/<img[^>]+src=["']([^"'>]+)["']/i);
  return match ? match[1] : null;
}

function getPostImage(post: any): string | null {
  if (!post) return null;
  
  // Check if image_urls array exists and has valid URLs
  if (Array.isArray(post.image_urls) && post.image_urls.length > 0) {
    const imagePath = post.image_urls[0];
    if (typeof imagePath === 'string' && imagePath.trim() !== '') {
      if (imagePath.startsWith('http')) {
        return imagePath;
      }
      return `https://handicap-internatioanl.fr${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
    }
  }

  // Try to extract image from content
  const fromContent = extractFirstImage(post.content || '');
  if (fromContent && fromContent.trim() !== '') {
    return fromContent;
  }

  return null;
}

function getPostImageWithFallbacks(post: any): string[] {
  if (!post) return [];
  
  const images: string[] = [];
  
  // Add images from image_urls array
  if (Array.isArray(post.image_urls) && post.image_urls.length > 0) {
    post.image_urls.forEach((imagePath: string) => {
      if (typeof imagePath === 'string' && imagePath.trim() !== '') {
        if (imagePath.startsWith('http')) {
          images.push(imagePath);
        } else {
          images.push(`https://handicap-internatioanl.fr${imagePath.startsWith('/') ? '' : '/'}${imagePath}`);
        }
      }
    });
  }

  // Add image from content if no other images found
  if (images.length === 0) {
    const fromContent = extractFirstImage(post.content || '');
    if (fromContent && fromContent.trim() !== '') {
      images.push(fromContent);
    }
  }

  return images;
}

function getExcerptFromContent(html?: string | null, wordCount = 15): string {
  if (!html) return '';
  const text = html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  const words = text.split(/\s+/);
  return words.slice(0, wordCount).join(' ') + (words.length > wordCount ? '...' : '');
}

const getCategoryName = (category: string | any | undefined, categories: any[]): string => {
  if (!category) return 'Uncategorized';
  if (typeof category === 'object') return category.name || 'Uncategorized';
  const foundCategory = categories.find(c => c._id === category);
  return foundCategory?.name || 'Uncategorized';
};

const getAuthorName = (author: string | any | null): string => {
  if (!author || author === null) return 'Unknown';
  if (typeof author === 'string') return 'Unknown';
  return author?.name || 'Unknown';
};

// Related Post Card Component
function RelatedPostCard({ post, categories }: { post: any; categories: any[] }) {
  const postUrl = `/${post.slug}`;
  const firstCategory = post.categoryIds?.[0];
  const categoryName = getCategoryName(firstCategory, categories);

  return (
    <Link href={postUrl} className="block group">
      <div className="bg-white rounded-lg p-3 shadow hover:shadow-md transition mb-4">
        <LazyImage
          src={getPostImage(post) || 'https://placehold.co/200x100?text=No+Image'}
          alt={post.title}
          className="w-full h-20 object-cover rounded mb-2"
          imageUrls={getPostImageWithFallbacks(post)}
        />
        <span className="bg-red-600 text-white text-xs px-2 py-0.5 rounded mb-1 inline-block">
          {categoryName}
        </span>
        <h4 className="text-gray-900 text-xs font-semibold mb-1 line-clamp-2">{post.title}</h4>
        <div className="text-gray-500 text-xs">
          {post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}
        </div>
      </div>
    </Link>
  );
}

export function PostViewSSR({ initialData }: PostViewSSRProps) {
  const params = useParams();
  const categorySlug = params?.categorySlug as string;
  const subcategorySlug = params?.subcategorySlug as string;
  
  const [post] = useState(initialData.post);
  const [allPosts, setAllPosts] = useState(initialData.posts);
  const [posts, setPosts] = useState(initialData.posts);
  const [categories] = useState(initialData.categories);
  
  const router = useRouter();
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  
  // Navigation scroll state
  const navRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);

  useEffect(() => {
    setMounted(true);
    const timer = setTimeout(() => {
      checkScrollState();
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (categories.length > 0) {
      const timer = setTimeout(() => {
        checkScrollState();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [categories]);

  useEffect(() => {
    const handleResize = () => {
      checkScrollState();
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const checkScrollState = () => {
    if (navRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = navRef.current;
      const hasOverflow = scrollWidth > clientWidth;
      
      setShowLeftArrow(scrollLeft > 5);
      setShowRightArrow(hasOverflow && scrollLeft < scrollWidth - clientWidth - 5);
    }
  };

  const scrollLeft = () => {
    if (navRef.current) {
      navRef.current.scrollBy({ left: -200, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (navRef.current) {
      navRef.current.scrollBy({ left: 200, behavior: 'smooth' });
    }
  };

  const handleDashboardNavigation = () => {
    if (!user) return;
    
    if (user.role === 'USER') {
      router.push('/dashboard/posts');
    } else {
      router.push('/dashboard');
    }
  };

  // Always show latest news from any category
  const latestNewsPosts = [...posts].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 8);

  // Find current category and subcategory objects
  const currentCategory = categories.find((c: any) => c.slug === categorySlug && c.parentId === null);
  const currentSubcategory = categories.find((c: any) => c.slug === subcategorySlug && currentCategory && c.parentId === currentCategory._id);

  const processContent = (html: string) => {
    if (!html) {
      return { processedHtml: '', headings: [] };
    }

    const $ = cheerio.load(html);
    const headings: { id: string; text: string; level: number }[] = [];

    $('h2, h3').each((index: number, element: cheerio.Element) => {
      const el = $(element);
      const text = el.text();
      const id = text.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');
      
      el.attr('id', id);

      if (element.type === 'tag') {
        headings.push({
          id: id,
          text: text,
          level: parseInt(element.tagName.substring(1), 10),
        });
      }
    });

    return { processedHtml: $.html(), headings };
  };

  const { processedHtml, headings } = processContent(post.content);

  // Get main category for the current post
  const mainCategory = getCategoryName(post.categoryIds?.[0], categories);

  // Helper to get related posts (same category, exclude current post)
  const relatedPosts = posts
    .filter(
      (p) =>
        (p._id !== post?._id && p.id !== post?.id) &&
        p.categoryIds?.some((cat: any) => {
          const postCategoryId = cat._id || cat.id || cat;
          const currentPostCategoryId = (post.categoryIds?.[0]?._id || post.categoryIds?.[0]?.id || post.categoryIds?.[0]);
          return postCategoryId === currentPostCategoryId;
        })
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const handleImageError = (postId: string) => {
    // Image error handling
    console.warn('Image failed to load for post:', postId);
  };

  const placeholderImg = 'https://placehold.co/100x100?text=No+Image';

  if (!post) return null;

  // Helper to build post detail URL
  function getPostUrl(p: any) {
    return `/${p.slug}`;
  }

  // Filter parent categories (those without parentId)
  const parentCategories = categories.filter(category => 
    !category.parentId
  );

  return (
    <div className="flex flex-col min-h-screen bg-zinc-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-4xl font-bold text-red-600 mb-2">
                <Link href="/" className="hover:text-red-700 transition-colors">
                  Handicap International
                </Link>
              </h1>
              <p className="text-sm text-gray-600">Breaking News. Breaking Barriers.</p>
            </div>
            
            <div className="bg-gray-200 p-8 flex items-center justify-center" style={{width: '400px', height: '120px'}}>
              <AdPlaceholder width={400} height={120} />
            </div>
          </div>
        </div>
      </header>
      
      {/* Category Navbar */}
      <nav className="bg-white border-b border-gray-200 relative">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between py-3">
            {/* Left Arrow */}
            {showLeftArrow && (
              <button
                onClick={scrollLeft}
                className="absolute left-2 top-1/2 -translate-y-1/2 z-20 bg-white border border-gray-300 rounded-full p-2 shadow-lg hover:shadow-xl transition-all hover:scale-105"
                aria-label="Scroll left"
              >
                <ChevronLeft className="h-4 w-4 text-gray-700" />
              </button>
            )}

            <div 
              ref={navRef}
              className="flex items-center space-x-10 overflow-x-auto scrollbar-hide px-10 md:px-2"
              onScroll={checkScrollState}
            >
              <Link 
                href="/" 
                className="text-red-600 font-semibold text-sm uppercase border-b-2 border-red-600 pb-2 pt-2 mr-4 whitespace-nowrap"
              >
                HOME
              </Link>
              {parentCategories.slice(0, 8).map((category) => {
                const isActive = post.categoryIds?.some((postCat: any) => {
                  const postCategoryId = postCat._id || postCat.id || postCat;
                  if (postCategoryId === category._id) return true;
                  const postCategoryObj = categories.find(cat => (cat._id || cat.id) === postCategoryId);
                  return postCategoryObj?.parentId === category._id;
                });

                return (
                  <Link
                    key={category._id}
                    href={`/${category.slug}`}
                    className={`font-semibold text-sm uppercase transition-colors px-2 py-2 whitespace-nowrap ${
                      isActive 
                        ? 'text-red-600 border-b-2 border-red-600' 
                        : 'text-gray-700 hover:text-red-600'
                    }`}
                  >
                    {category.name}
                  </Link>
                );
              })}
            </div>

            {showRightArrow && (
              <button
                onClick={scrollRight}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-20 bg-white border border-gray-300 rounded-full p-2 shadow-lg hover:shadow-xl transition-all hover:scale-105"
                aria-label="Scroll right"
              >
                <ChevronRight className="h-4 w-4 text-gray-700" />
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Main Content + Sidebar */}
      <main className="max-w-7xl mx-auto flex flex-col md:flex-row gap-8 px-4 py-10 flex-1">
        {/* Main Post Content */}
        <div className="flex-[2] bg-white rounded-xl shadow p-8 mb-8 md:mb-0">
          <div className="mb-4">
            <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded">
              {mainCategory}
            </span>
          </div>
          
          <h2 className="text-3xl font-bold mb-4 text-zinc-900">{post.title}</h2>
          
          <div className="text-gray-500 mb-6">
            {post.authorId?.name && <span>By {getAuthorName(post.authorId)} | </span>}
            <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
          </div>

          {/* Featured Image */}
          {getPostImage(post) && (
            <div className="mb-8">
              <LazyImage
                src={getPostImage(post)!}
                alt={post.title}
                className="w-full h-64 md:h-96 object-cover rounded-lg"
                imageUrls={getPostImageWithFallbacks(post)}
                priority={true}
              />
            </div>
          )}
          
          {/* Advertisement Banner */}
          <div className="w-full bg-zinc-100 border border-zinc-300 rounded-lg flex flex-col items-center py-6 mb-8">
            <span className="text-xs uppercase tracking-widest text-zinc-500 mb-2">Advertisement</span>
            <AdPlaceholder width={800} height={100} className="w-full max-w-2xl" />
          </div>
          
          {/* Post Content */}
          {post.content && (
            <div className="prose prose-lg max-w-none mb-8 text-zinc-800
              [&_ul]:list-disc [&_ul]:ml-6 [&_ul]:my-4 [&_ul]:pl-2
              [&_ol]:list-decimal [&_ol]:ml-6 [&_ol]:my-4 [&_ol]:pl-2
              [&_li]:my-2 [&_li]:pl-1
              [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-4
              [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mt-6 [&_h1]:mb-4
              [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-5 [&_h2]:mb-3
              [&_h3]:text-lg [&_h3]:font-bold [&_h3]:mt-4 [&_h3]:mb-2
              [&_h4]:text-base [&_h4]:font-bold [&_h4]:mt-3 [&_h4]:mb-2
              [&_h5]:text-sm [&_h5]:font-bold [&_h5]:mt-2 [&_h5]:mb-1
              [&_h6]:text-xs [&_h6]:font-bold [&_h6]:mt-2 [&_h6]:mb-1
              [&_p]:my-4 [&_p]:leading-7
              [&_a]:text-blue-600 [&_a]:underline hover:[&_a]:text-blue-800
              [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded [&_img]:my-4
              [&_table]:w-full [&_table]:border-collapse [&_table]:border [&_table]:border-gray-300 [&_table]:text-sm
              [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-100 [&_th]:px-2 [&_th]:py-2 [&_th]:font-bold [&_th]:text-xs
              [&_td]:border [&_td]:border-gray-300 [&_td]:px-2 [&_td]:py-2 [&_td]:text-xs
              [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm [&_code]:font-mono
              [&_pre]:bg-gray-100 [&_pre]:p-4 [&_pre]:rounded [&_pre]:overflow-x-auto [&_pre]:my-4"
            >
              <PostContent content={processedHtml} headings={headings} />
            </div>
          )}

          {/* Tags */}
          {post.tagIds && post.tagIds.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-6 pt-6 border-t">
              <span className="text-sm font-medium text-gray-600 mr-2">Tags:</span>
              {post.tagIds.map((tag: any) => (
                <Badge key={tag._id || tag.id} variant="secondary" className="text-xs">
                  #{tag.name}
                </Badge>
              ))}
            </div>
          )}
        </div>
        
        {/* Sidebar: Related Posts + Latest News */}
        <aside className="flex-1 min-w-[260px] space-y-8">
          {/* Related Posts */}
          {relatedPosts.length > 0 && (
            <div className="bg-white rounded-xl shadow p-6">
              <h3 className="text-lg font-bold mb-4 text-zinc-900 border-b pb-2">Related Posts</h3>
              <div className="flex flex-col gap-4">
                {relatedPosts.map((related) => (
                  <RelatedPostCard key={related._id || related.id} post={related} categories={categories} />
                ))}
              </div>
            </div>
          )}

          {/* Latest News */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-bold mb-4 text-zinc-900 border-b pb-2">Latest News</h3>
            <div className="space-y-4">
              {latestNewsPosts.slice(0, 6).map(latestPost => (
                <div key={latestPost._id || latestPost.id} className="flex gap-3 pb-3 border-b border-gray-100 last:border-b-0">
                  {getPostImage(latestPost) && (
                    <LazyImage
                      src={getPostImage(latestPost)!}
                      alt={latestPost.title}
                      className="w-16 h-16 object-cover rounded flex-shrink-0"
                      imageUrls={getPostImageWithFallbacks(latestPost)}
                      onError={() => handleImageError(latestPost.id)}
                    />
                  )}
                  <div className="flex-grow min-w-0">
                    <Link href={getPostUrl(latestPost)} className="font-medium text-sm hover:underline line-clamp-2 mb-1 block">
                      {latestPost.title}
                    </Link>
                    <div className="text-xs text-gray-500 mb-1">
                      {new Date(latestPost.createdAt).toLocaleDateString()}
                    </div>
                    <div className="text-xs text-gray-400 line-clamp-1">
                      {getExcerptFromContent(latestPost.content, 10)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar Advertisement */}
          <div className="bg-zinc-100 border border-zinc-300 rounded-lg flex flex-col items-center py-6">
            <span className="text-xs uppercase tracking-widest text-zinc-500 mb-2">Advertisement</span>
            <AdPlaceholder width={300} height={600} className="w-full max-w-xs" />
          </div>
        </aside>
      </main>
      
      {/* Bottom Advertisement Banner */}
      <div className="w-full bg-zinc-100 border border-zinc-300 rounded-lg flex flex-col items-center py-8 my-8 max-w-7xl mx-auto">
        <span className="text-xs uppercase tracking-widest text-zinc-500 mb-2">Advertisement</span>
        <AdPlaceholder width={1200} height={120} className="w-full max-w-5xl" />
      </div>
    </div>
  );
}