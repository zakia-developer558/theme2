'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import Footer from '@/components/ui/footer2';
import { Facebook, Twitter, Instagram, Youtube, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import {
  NavigationMenu,
  NavigationMenuList,
  NavigationMenuItem,
} from '@/components/ui/navigation-menu';
import { LazyImage } from '@/components/ui/LazyImage';
import { SearchBar } from '@/components/ui/SearchBar';
import { AdPlaceholder } from '@/components/ui/AdPlaceholder';
import { ImagePreloader } from '@/components/ui/ImagePreloader';

// Type Definitions
interface Author {
  _id: string;
  name: string;
}

interface Category {
  _id: string;
  name: string;
  slug: string;
  parentId?: string;
}

interface Tag {
  id: string;
  name: string;
}

interface Post {
  _id: string;
  id?: string;
  title: string;
  slug: string;
  content: string;
  excerpt?: string;
  image_urls?: string[];
  categoryIds: (string | Category)[];
  tagIds: (string | Tag)[];
  authorId: string | Author | null;
  createdAt: string;
}

interface Pagination {
  currentPage: number;
  totalPages: number;
  totalPosts?: number;
}

interface ApiResponse {
  data: Post[];
  pagination: Pagination;
}

interface ModernArticlesSSRProps {
  initialData?: {
    posts: Post[];
    categories: Category[];
    tags: Tag[];
    pagination: Pagination;
  };
}

// Simple skeleton component
const SkeletonPost: React.FC = () => (
  <div className="w-full flex flex-col gap-2 animate-pulse">
    <div className="w-full h-48 bg-zinc-300 dark:bg-zinc-700 rounded" />
    <div className="h-4 bg-zinc-300 dark:bg-zinc-700 rounded w-3/4" />
    <div className="h-4 bg-zinc-300 dark:bg-zinc-700 rounded w-1/2" />
  </div>
);

const placeholderImg = 'https://placehold.co/600x400?text=No+Image';
const imageBaseUrl = 'https://handicap-internatioanl.fr';

// Helper functions
function extractFirstImage(html?: string | null): string | null {
  if (!html) return null;
  const match = html.match(/<img[^>]+src=["']([^"'>]+)["']/i);
  return match ? match[1] : null;
}

function getPostImage(post: Post): string | null {
  if (!post) return null;
  
  // Check if image_urls array exists and has valid URLs
  if (Array.isArray(post.image_urls) && post.image_urls.length > 0) {
    const imagePath = post.image_urls[0];
    if (typeof imagePath === 'string' && imagePath.trim() !== '') {
      if (imagePath.startsWith('http')) {
        return imagePath;
      }
      return `${imageBaseUrl}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
    }
  }

  // Try to extract image from content
  const fromContent = extractFirstImage(post.content || '');
  if (fromContent && fromContent.trim() !== '') {
    return fromContent;
  }

  // Return null if no valid image found (will use placeholder)
  return null;
}

function getPostImageWithFallbacks(post: Post): string[] {
  if (!post) return [];
  
  const images: string[] = [];
  
  // Add images from image_urls array
  if (Array.isArray(post.image_urls) && post.image_urls.length > 0) {
    post.image_urls.forEach((imagePath: string) => {
      if (typeof imagePath === 'string' && imagePath.trim() !== '') {
        if (imagePath.startsWith('http')) {
          images.push(imagePath);
        } else {
          images.push(`${imageBaseUrl}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`);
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

// Helper functions for getting names
const getAuthorName = (author: string | Author | null): string => {
  if (!author || author === null) return 'Unknown';
  if (typeof author === 'string') return 'Unknown';
  return author?.name || 'Unknown';
};

const getCategoryName = (category: string | Category | undefined, categories: Category[]): string => {
  if (!category) return 'Uncategorized';
  if (typeof category === 'object') return category.name || 'Uncategorized';
  const foundCategory = categories.find(c => c._id === category);
  return foundCategory?.name || 'Uncategorized';
};

const getTagName = (tag: string | Tag | undefined, tags: Tag[]): string => {
  if (!tag) return '';
  if (typeof tag === 'object') return tag.name || '';
  const foundTag = tags.find(t => t.id === tag);
  return foundTag?.name || '';
};

// RightColumnPostCard component
function RightColumnPostCard({ post, categories }: { post: Post; categories: Category[] }) {
  const postUrl = `/${post.slug}`;
  const firstCategory = post.categoryIds?.[0];
  const categoryName = getCategoryName(firstCategory, categories);

  return (
    <Link href={postUrl}>
      <div className="bg-white rounded-lg p-3 cursor-pointer hover:shadow-md transition-shadow">
        <LazyImage
          src={getPostImage(post) || placeholderImg}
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

export default function ModernArticlesSSR({ initialData }: ModernArticlesSSRProps) {
  const [mounted, setMounted] = useState(false);
  const { user } = useAuth();
  const router = useRouter();
  
  // State management
  const [allPosts, setAllPosts] = useState<Post[]>(initialData?.posts || []);
  const [posts, setPosts] = useState<Post[]>(initialData?.posts || []);
  const [categories, setCategories] = useState<Category[]>(initialData?.categories || []);
  const [tags, setTags] = useState<Tag[]>(initialData?.tags || []);
  const [pagination, setPagination] = useState<Pagination>(initialData?.pagination || { currentPage: 1, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Navigation scroll state
  const navRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);
  const loaderRef = useRef<HTMLDivElement>(null);

  // Get parent categories
  const parentCategories = categories.filter(category => !category.parentId);

  // Debounce utility
  function debounce(fn: (...args: any[]) => void, delay: number) {
    let timer: ReturnType<typeof setTimeout>;
    return (...args: any[]) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

   
  const checkScrollState = () => {
    if (navRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = navRef.current;
      const hasOverflow = scrollWidth > clientWidth;
      setShowLeftArrow(scrollLeft > 5);
      setShowRightArrow(hasOverflow && scrollLeft < scrollWidth - clientWidth - 5);
    }
  };

  const debouncedCheckScrollState = useCallback(debounce(checkScrollState, 100), [categories]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    async function fetchData() {
      try {
        setIsLoading(true);
        console.log('Fetching data...');
        
        const [postsResponse, categoriesResponse, tagsResponse] = await Promise.all([
          api.get('/posts'),
          api.get('/categories'), 
          api.get('/tags'),
        ]);
        
        console.log('Posts response:', postsResponse);
        console.log('Categories response:', categoriesResponse);
        console.log('Tags response:', tagsResponse);
        
        // Handle the API response structure
        // Check if the response has a 'data' property (new structure)
        const postsData = postsResponse?.data || postsResponse || [];
        const paginationData = postsResponse?.pagination || { currentPage: 1, totalPages: 1 };
        const categoriesData = categoriesResponse?.data || categoriesResponse || [];
        const tagsData = tagsResponse?.data || tagsResponse || [];
        
        console.log('Processed posts data:', postsData);
        console.log('Processed pagination:', paginationData);
        
        setAllPosts(postsData);
        setPosts(postsData);
        setCategories(categoriesData);
        setTags(tagsData);
        setPagination(paginationData);
        
      } catch (err) {
        console.error('Error fetching data:', err);
        setError('Failed to fetch data');
      } finally {
        setIsLoading(false);
      }
    }
    
    // Only fetch if we don't have initial data
    if (!initialData?.posts?.length) {
      fetchData();
    }
  }, []);

  // Infinite scroll logic
  const fetchMorePosts = async () => {
    if (isLoading || pagination.currentPage >= pagination.totalPages) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const nextPage = pagination.currentPage + 1;
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
      const response = await fetch(`${apiBaseUrl}/posts?page=${nextPage}&limit=20`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch posts');
      }

      const responseData = await response.json();
      console.log('Infinite scroll response:', responseData);
      
      // Handle the API response structure
      const newPosts = responseData?.data || responseData || [];
      const newPagination = responseData?.pagination || { currentPage: nextPage, totalPages: nextPage };

      setAllPosts(prev => [...prev, ...newPosts]);
      setPosts(prev => [...prev, ...newPosts]);
      setPagination(newPagination);

    } catch (err: any) {
      console.error('Error fetching more posts:', err);
      setError(err?.message || 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  };

  // Intersection observer for infinite loading
  useEffect(() => {
    const node = loaderRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      entries => {
        const first = entries[0];
        if (first.isIntersecting && !isLoading && !searchQuery.trim()) {
          fetchMorePosts();
        }
      },
      { rootMargin: '1000px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loaderRef.current, isLoading, pagination, searchQuery]);

  // Search functionality
  useEffect(() => {
    if (searchQuery.trim() && searchQuery.trim().length >= 2) {
      const searchTerm = searchQuery.toLowerCase().trim();
      const searchWords = searchTerm.split(' ').filter(word => word.length > 1);
      
      const filteredPosts = allPosts.filter(post => {
        const title = (post.title || '').toLowerCase();
        const content = (post.content || '').toLowerCase();
        const excerpt = (post.excerpt || '').toLowerCase();
        const categoryNames = (post.categoryIds || [])
          .map(cat => getCategoryName(cat, categories))
          .join(' ')
          .toLowerCase();
        const tagNames = (post.tagIds || [])
          .map(tag => getTagName(tag, tags))
          .join(' ')
          .toLowerCase();
        
        const searchableText = `${title} ${content} ${excerpt} ${categoryNames} ${tagNames}`;
        
        return searchWords.every(word => searchableText.includes(word));
      });
      
      const sortedPosts = filteredPosts.sort((a, b) => {
        const aTitle = (a.title || '').toLowerCase();
        const bTitle = (b.title || '').toLowerCase();
        const aExactTitle = aTitle === searchTerm ? 3 : 0;
        const bExactTitle = bTitle === searchTerm ? 3 : 0;
        const aTitleStarts = aTitle.startsWith(searchTerm) ? 2 : 0;
        const bTitleStarts = bTitle.startsWith(searchTerm) ? 2 : 0;
        const aTitleContains = aTitle.includes(searchTerm) ? 1 : 0;
        const bTitleContains = bTitle.includes(searchTerm) ? 1 : 0;
        const aScore = aExactTitle + aTitleStarts + aTitleContains;
        const bScore = bExactTitle + bTitleStarts + bTitleContains;
        return bScore - aScore;
      });
      
      setPosts(sortedPosts);
    } else {
      setPosts(allPosts);
    }
  }, [allPosts, searchQuery, categories, tags]);

  const scrollLeft = () => {
    if (navRef.current) {
      navRef.current.scrollBy({ left: -200, behavior: 'smooth' });
      setTimeout(checkScrollState, 250);
    }
  };

  const scrollRight = () => {
    if (navRef.current) {
      navRef.current.scrollBy({ left: 200, behavior: 'smooth' });
      setTimeout(checkScrollState, 250);
    }
  };

  const handleDashboardNavigation = () => {
    if (!user) return;
    if ((user as any).role === 'USER') {
      router.push('/dashboard/posts');
    } else {
      router.push('/dashboard');
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleImageError = (postId: string | undefined) => {
    console.warn('Image failed to load for post:', postId);
  };

  const getPostUrl = (post: Post) => {
    return `/${post.slug}`;
  };

  useEffect(() => {
    if (categories.length > 0) {
      const timer = setTimeout(() => {
        checkScrollState();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [categories]);

  // Add debug logging
  console.log('Current state:', {
    postsLength: posts.length,
    allPostsLength: allPosts.length,
    categoriesLength: categories.length,
    pagination,
    isLoading,
    error
  });

  return (
    <div className="flex flex-col min-h-screen bg-white">
      {/* Preload critical images */}
      {posts.length > 0 && posts[0] && getPostImage(posts[0]) && (
        <ImagePreloader 
          imageUrl={getPostImage(posts[0])!} 
          priority={true}
          preloadMultiple={
            posts.slice(0, 3)
              .map(post => getPostImage(post))
              .filter(Boolean) as string[]
          }
        />
      )}

      <style jsx>{`
        @keyframes scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-scroll {
          animation: scroll 30s linear infinite;
          width: calc(220px * 14 + 24px * 13);
        }
        .carousel-img {
          height: 150px;
          object-fit: cover;
        }
      `}</style>

      {/* Top Red Bar with Navigation */}
      <div className="bg-red-600 text-white py-2 px-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center text-sm">
          <div className="flex items-center space-x-8">
            <Link href="/blog" className="hover:text-red-200 mr-2">Blog</Link>
            <span>•</span>
            <Link href="/economy" className="hover:text-red-200 mr-2">Economy</Link>
            <span>•</span>
            <Link href="/business" className="hover:text-red-200 mr-2">Business</Link>
            <span>•</span>
            <Link href="/global" className="hover:text-red-200 mr-2">Global</Link>
          </div>
          
          <div className="flex items-center space-x-8">
            <div className="flex items-center space-x-6">
              <Facebook className="h-4 w-4 mr-2 hover:text-red-200 cursor-pointer" />
              <Instagram className="h-4 w-4 mr-2 hover:text-red-200 cursor-pointer" />
              <div className="w-4 h-4 mr-2 bg-orange-500 rounded-sm flex items-center justify-center text-white text-xs font-bold">G</div>
              <div className="w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-white text-xs">@</div>
            </div>
            <span>{mounted ? new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : ''}</span>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="bg-white">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-5xl font-bold text-red-600 mb-2">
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

      {/* Navigation Bar with Categories and Search */}
      <nav className="bg-white border-b border-gray-200 relative">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between py-3">
            {/* Categories Navigation with scroll arrows */}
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
              onScroll={debouncedCheckScrollState}
            >
              <Link 
                href="/" 
                className="text-red-600 font-semibold text-sm uppercase border-b-2 border-red-600 pb-2 pt-2 mr-4 whitespace-nowrap"
              >
                HOME
              </Link>
              {parentCategories.slice(0, 8).map((category) => (
                <Link
                  key={category._id}
                  href={`/${category.slug}`}
                  className="text-gray-700 hover:text-red-600 font-semibold text-sm uppercase transition-colors px-2 py-2 whitespace-nowrap"
                >
                  {category.name}
                </Link>
              ))}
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
            
            {/* Search */}
            <div className="flex items-center ml-4">
              <SearchBar onSearch={handleSearch} />
            </div>
          </div>
        </div>
      </nav>

     

      {/* Loading State */}
      {isLoading && posts.length === 0 && (
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonPost key={i} />
            ))}
          </div>
        </div>
      )}

      {/* No Posts Message */}
      {!isLoading && posts.length === 0 && !searchQuery && (
        <div className="max-w-7xl mx-auto px-4 py-16 text-center">
          <h2 className="text-2xl font-semibold text-gray-900 mb-4">No posts found</h2>
          <p className="text-gray-600">Check back later for new content.</p>
        </div>
      )}

      {/* Search Results Indicator */}
      {searchQuery && searchQuery.trim().length >= 2 && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  Search results for "{searchQuery}"
                </h3>
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                  {posts.length} article{posts.length !== 1 ? 's' : ''} found
                </p>
              </div>
              <button
                onClick={() => handleSearch('')}
                className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 text-sm font-medium"
              >
                Clear search
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search Results Layout */}
      {searchQuery && searchQuery.trim().length >= 2 && posts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 py-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map(post => (
              <div key={post._id || post.id} className="flex flex-col bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                {getPostImage(post) && (
                  <LazyImage
                    src={getPostImage(post)!}
                    alt={post.title}
                    className="w-full h-48 object-cover"
                    imageUrls={getPostImageWithFallbacks(post)}
                    onError={() => handleImageError(post._id || post.id)}
                  />
                )}
                <div className="p-4 flex-1 flex flex-col">
                  <span className="bg-red-600 text-white text-xs px-2 py-1 rounded mb-2 inline-block w-fit">
                    {getCategoryName(post.categoryIds?.[0], categories)}
                  </span>
                  <h3 className="text-lg font-semibold mb-2 line-clamp-2">
                    <Link href={getPostUrl(post)} className="hover:underline underline-offset-2 transition-all text-gray-900">
                      {post.title}
                    </Link>
                  </h3>
                  <p className="text-gray-600 text-sm line-clamp-3 mb-3 flex-1">
                    {getExcerptFromContent(post.content, 25)}
                  </p>
                  <div className="flex items-center justify-between mt-auto">
                    <div className="text-xs text-gray-500">
                      {post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}
                    </div>
                    <Button asChild size="sm" variant="outline" className="text-xs">
                      <Link href={getPostUrl(post)}>
                        Read More
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* No search results */}
      {posts.length === 0 && searchQuery && searchQuery.trim().length >= 2 && (
        <div className="max-w-7xl mx-auto px-4 text-center py-12">
          <div className="text-gray-500 text-lg mb-2">
            No articles found for "{searchQuery}"
          </div>
          <p className="text-gray-400 text-sm">
            Try different keywords or clear the search to see all articles.
          </p>
        </div>
      )}

      {/* Normal Layout - Only show when no search is active */}
      {(!searchQuery || searchQuery.trim().length < 2) && posts.length > 0 && (
        <>
          {/* Hero Section with Featured Articles */}
         {/* Hero Section with Featured Articles - COMPLETE FIXED VERSION */}
<section className="max-w-7xl mx-auto px-4 py-8">
  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 min-h-[450px]">
    
    {/* First large post - takes 6 columns */}
    {posts[0] && (
      <Link href={getPostUrl(posts[0])} className="md:col-span-6">
        <div className="relative rounded-xl overflow-hidden shadow-lg group h-full min-h-[450px] flex flex-col justify-end cursor-pointer">
          <LazyImage
            src={getPostImage(posts[0]) || placeholderImg}
            alt={posts[0].title}
            className="absolute inset-0 w-full h-full object-cover"
            imageUrls={getPostImageWithFallbacks(posts[0])}
            priority={true}
            onError={() => handleImageError(posts[0]._id || posts[0].id)}
          />
          <div className="absolute inset-0 bg-black/50 group-hover:bg-black/60 transition" />
          <div className="absolute top-3 left-3 z-10">
            <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded">
              {getCategoryName(posts[0].categoryIds?.[0], categories)}
            </span>
          </div>
          <div className="relative z-10 px-6 pb-8">
            <h2 className="text-white text-xl md:text-2xl font-bold mb-2 drop-shadow-lg">{posts[0].title}</h2>
            <div className="flex items-center text-white text-xs opacity-90">
              <span>{getAuthorName(posts[0].authorId)}</span>
              <span className="mx-2">•</span>
              <span>{posts[0].createdAt ? new Date(posts[0].createdAt).toLocaleDateString() : ''}</span>
            </div>
          </div>
        </div>
      </Link>
    )}

    {/* Second large post - takes 3 columns */}
    {posts[1] && (
      <Link href={getPostUrl(posts[1])} className="md:col-span-3">
        <div className="relative rounded-xl overflow-hidden shadow-lg group h-full min-h-[450px] flex flex-col justify-end cursor-pointer">
          <LazyImage
            src={getPostImage(posts[1]) || placeholderImg}
            alt={posts[1].title}
            className="absolute inset-0 w-full h-full object-cover"
            imageUrls={getPostImageWithFallbacks(posts[1])}
            onError={() => handleImageError(posts[1]._id || posts[1].id)}
          />
          <div className="absolute inset-0 bg-black/50 group-hover:bg-black/60 transition" />
          <div className="absolute top-3 left-3 z-10">
            <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded">
              {getCategoryName(posts[1].categoryIds?.[0], categories)}
            </span>
          </div>
          <div className="relative z-10 px-6 pb-8">
            <h2 className="text-white text-xl md:text-2xl font-bold mb-2 drop-shadow-lg">{posts[1].title}</h2>
            <div className="flex items-center text-white text-xs opacity-90">
              <span>{getAuthorName(posts[1].authorId)}</span>
              <span className="mx-2">•</span>
              <span>{posts[1].createdAt ? new Date(posts[1].createdAt).toLocaleDateString() : ''}</span>
            </div>
          </div>
        </div>
      </Link>
    )}

    {/* Third column with two stacked posts - takes 3 columns */}
    <div className="md:col-span-3 flex flex-col gap-3">
      {/* Third post - top half */}
      {posts[2] && (
        <Link href={getPostUrl(posts[2])} className="flex-1">
          <div className="relative rounded-xl overflow-hidden shadow-lg group h-full min-h-[220px] flex flex-col justify-end cursor-pointer">
            <LazyImage
              src={getPostImage(posts[2]) || placeholderImg}
              alt={posts[2].title}
              className="absolute inset-0 w-full h-full object-cover"
              imageUrls={getPostImageWithFallbacks(posts[2])}
              onError={() => handleImageError(posts[2]._id || posts[2].id)}
            />
            <div className="absolute inset-0 bg-black/50 group-hover:bg-black/60 transition" />
            <div className="absolute top-3 left-3 z-10">
              <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded">
                {getCategoryName(posts[2].categoryIds?.[0], categories)}
              </span>
            </div>
            <div className="relative z-10 px-4 pb-4">
              <h2 className="text-white text-lg font-bold mb-2 drop-shadow-lg line-clamp-2">{posts[2].title}</h2>
              <div className="flex items-center text-white text-xs opacity-90">
                <span>{getAuthorName(posts[2].authorId)}</span>
                <span className="mx-2">•</span>
                <span>{posts[2].createdAt ? new Date(posts[2].createdAt).toLocaleDateString() : ''}</span>
              </div>
            </div>
          </div>
        </Link>
      )}

      {/* Fourth post - bottom half */}
      {posts[3] && (
        <Link href={getPostUrl(posts[3])} className="flex-1">
          <div className="relative rounded-xl overflow-hidden shadow-lg group h-full min-h-[220px] flex flex-col justify-end cursor-pointer">
            <LazyImage
              src={getPostImage(posts[3]) || placeholderImg}
              alt={posts[3].title}
              className="absolute inset-0 w-full h-full object-cover"
              imageUrls={getPostImageWithFallbacks(posts[3])}
              onError={() => handleImageError(posts[3]._id || posts[3].id)}
            />
            <div className="absolute inset-0 bg-black/50 group-hover:bg-black/60 transition" />
            <div className="absolute top-3 left-3 z-10">
              <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded">
                {getCategoryName(posts[3].categoryIds?.[0], categories)}
              </span>
            </div>
            <div className="relative z-10 px-4 pb-4">
              <h2 className="text-white text-lg font-bold mb-2 drop-shadow-lg line-clamp-2">{posts[3].title}</h2>
              <div className="flex items-center text-white text-xs opacity-90">
                <span>{getAuthorName(posts[3].authorId)}</span>
                <span className="mx-2">•</span>
                <span>{posts[3].createdAt ? new Date(posts[3].createdAt).toLocaleDateString() : ''}</span>
              </div>
            </div>
          </div>
        </Link>
      )}
    </div>
  </div>
</section>

          {/* Two Column Layout Sections */}
          {posts.length > 4 && (
            <section className="max-w-7xl mx-auto px-4 py-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                {/* Left Column */}
                <div>
                  {posts[4] && (
                    <Link href={getPostUrl(posts[4])}>
                      <div className="flex flex-col md:flex-row gap-6 mb-6 cursor-pointer hover:shadow-md transition-shadow">
                        <LazyImage
                          src={getPostImage(posts[4]) || placeholderImg}
                          alt={posts[4].title}
                          className="w-full md:w-64 h-48 md:h-56 object-cover rounded-xl shadow"
                          imageUrls={getPostImageWithFallbacks(posts[4])}
                          onError={() => handleImageError(posts[4]._id || posts[4].id)}
                        />
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded mb-2 inline-block">
                              {getCategoryName(posts[4].categoryIds?.[0], categories)}
                            </span>
                            <h3 className="text-lg md:text-xl font-bold mb-2">{posts[4].title}</h3>
                            <div className="flex items-center text-xs text-gray-500 mb-2 gap-2">
                              <span>{getAuthorName(posts[4].authorId)}</span>
                              <span className="text-gray-400">&#9679;</span>
                              <span>{posts[4].createdAt ? new Date(posts[4].createdAt).toLocaleDateString() : ''}</span>
                            </div>
                            <p className="text-gray-600 text-sm line-clamp-2">{getExcerptFromContent(posts[4].content)}</p>
                          </div>
                        </div>
                      </div>
                    </Link>
                  )}
                  
                  {/* Stacked Small Posts */}
                  <div className="flex flex-col gap-4">
                    {posts.slice(5, 8).map((post, i) => (
                      <Link href={getPostUrl(post)} key={post._id || post.id || i}>
                        <div className="flex gap-4 items-center cursor-pointer hover:bg-gray-50 p-2 rounded transition">
                          <LazyImage
                            src={getPostImage(post) || placeholderImg}
                            alt={post.title}
                            className="w-20 h-16 object-cover rounded-lg"
                            imageUrls={getPostImageWithFallbacks(post)}
                            onError={() => handleImageError(post._id || post.id)}
                          />
                          <div className="flex-1">
                            <span className="bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded mb-1 inline-block">
                              {getCategoryName(post.categoryIds?.[0], categories)}
                            </span>
                            <h4 className="font-semibold text-sm mb-1">{post.title}</h4>
                            <div className="flex items-center text-xs text-gray-500 gap-2">
                              <span>{getAuthorName(post.authorId)}</span>
                              <span className="text-gray-400">&#9679;</span>
                              <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Right Column */}
                <div>
                  {posts[8] && (
                    <Link href={getPostUrl(posts[8])}>
                      <div className="flex flex-col md:flex-row gap-6 mb-6 cursor-pointer hover:shadow-md transition-shadow">
                        <LazyImage
                          src={getPostImage(posts[8]) || placeholderImg}
                          alt={posts[8].title}
                          className="w-full md:w-64 h-48 md:h-56 object-cover rounded-xl shadow"
                          imageUrls={getPostImageWithFallbacks(posts[8])}
                          onError={() => handleImageError(posts[8]._id || posts[8].id)}
                        />
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded mb-2 inline-block">
                              {getCategoryName(posts[8].categoryIds?.[0], categories)}
                            </span>
                            <h3 className="text-lg md:text-xl font-bold mb-2">{posts[8].title}</h3>
                            <div className="flex items-center text-xs text-gray-500 mb-2 gap-2">
                              <span>{getAuthorName(posts[8].authorId)}</span>
                              <span className="text-gray-400">&#9679;</span>
                              <span>{posts[8].createdAt ? new Date(posts[8].createdAt).toLocaleDateString() : ''}</span>
                            </div>
                            <p className="text-gray-600 text-sm line-clamp-2">{getExcerptFromContent(posts[8].content)}</p>
                          </div>
                        </div>
                      </div>
                    </Link>
                  )}
                  
                  {/* Stacked Small Posts */}
                  <div className="flex flex-col gap-4">
                    {posts.slice(9, 12).map((post, i) => (
                      <Link href={getPostUrl(post)} key={post._id || post.id || i}>
                        <div className="flex gap-4 items-center cursor-pointer hover:bg-gray-50 p-2 rounded transition">
                          <LazyImage
                            src={getPostImage(post) || placeholderImg}
                            alt={post.title}
                            className="w-20 h-16 object-cover rounded-lg"
                            imageUrls={getPostImageWithFallbacks(post)}
                            onError={() => handleImageError(post._id || post.id)}
                          />
                          <div className="flex-1">
                            <span className="bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded mb-1 inline-block">
                              {getCategoryName(post.categoryIds?.[0], categories)}
                            </span>
                            <h4 className="font-semibold text-sm mb-1">{post.title}</h4>
                            <div className="flex items-center text-xs text-gray-500 gap-2">
                              <span>{getAuthorName(post.authorId)}</span>
                              <span className="text-gray-400">&#9679;</span>
                              <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Grid Layout with Right Sidebar */}
          {posts.length > 12 && (
            <section className="max-w-7xl mx-auto px-2 py-8">
              <div className="flex gap-6 items-start">
                {/* Left column: 2/3 width - Grid */}
                <div className="flex-[2] p-8 rounded-xl min-h-[200px]">
                  <div className="grid grid-cols-2 gap-6">
                    {posts.slice(12, 16).map((post, i) => (
                      <Link href={getPostUrl(post)} key={post._id || post.id || i}>
                        <div className="bg-white rounded-lg p-4 cursor-pointer hover:shadow-md transition-shadow">
                          <LazyImage
                            src={getPostImage(post) || placeholderImg}
                            alt={post.title}
                            className="w-full object-cover rounded-lg mb-3 h-[265px]"
                            imageUrls={getPostImageWithFallbacks(post)}
                            onError={() => handleImageError(post._id || post.id)}
                          />
                          <span className="bg-red-600 text-white text-xs px-2 py-1 rounded mb-2 inline-block">
                            {getCategoryName(post.categoryIds?.[0], categories)}
                          </span>
                          <h3 className="text-gray-900 font-semibold text-sm mb-2 line-clamp-2">{post.title}</h3>
                          <div className="flex items-center text-gray-500 text-xs gap-2">
                            <span>{getAuthorName(post.authorId)}</span>
                            <span>•</span>
                            <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
                
                {/* Right column: 1/3 width - Sidebar */}
                <div className="flex-1 p-6 rounded-xl min-h-[200px] mt-6">
                  <div className="flex flex-col gap-4">
                    {posts.slice(16, 20).map((post, i) => (
                      <RightColumnPostCard key={post._id || post.id || i} post={post} categories={categories} />
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Advertisement Section */}
          <section className="my-12 w-full">
            <div className="w-full max-w-7xl mx-auto bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-lg flex flex-col items-center py-8">
              <span className="text-xs uppercase tracking-widest text-zinc-500 mb-2">Advertisement</span>
              <AdPlaceholder width={1200} height={120} className="w-full max-w-5xl" />
            </div>
          </section>

          {/* Carousel Section */}
          {posts.length > 20 && (
            <section className="max-w-7xl mx-auto px-2 py-8">
              <h2 className="text-gray-900 text-2xl font-bold mb-6">Featured Stories</h2>
              <div className="relative overflow-hidden">
                <div className="flex gap-6 animate-scroll">
                  {/* First set of items */}
                  {posts.slice(20, 27).map((post, i) => (
                    <Link href={getPostUrl(post)} key={`first-${post._id || post.id || i}`}>
                      <div className="bg-white rounded-lg p-3 min-w-[220px] flex-shrink-0 cursor-pointer hover:shadow-md transition-shadow">
                        <LazyImage
                          src={getPostImage(post) || placeholderImg}
                          alt={post.title}
                          className="w-full carousel-img rounded-lg mb-2"
                          imageUrls={getPostImageWithFallbacks(post)}
                          onError={() => handleImageError(post._id || post.id)}
                        />
                        <span className="bg-red-600 text-white text-xs px-2 py-1 rounded mb-2 inline-block">
                          {getCategoryName(post.categoryIds?.[0], categories)}
                        </span>
                        <h3 className="text-gray-900 font-semibold text-sm mb-2 line-clamp-2">{post.title}</h3>
                        <div className="flex items-center text-gray-500 text-xs gap-2">
                          <span>{getAuthorName(post.authorId)}</span>
                          <span>•</span>
                          <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                  {/* Duplicate set for seamless loop */}
                  {posts.slice(20, 27).map((post, i) => (
                    <Link href={getPostUrl(post)} key={`second-${post._id || post.id || i}`}>
                      <div className="bg-white rounded-lg p-3 min-w-[220px] flex-shrink-0 cursor-pointer hover:shadow-md transition-shadow">
                        <LazyImage
                          src={getPostImage(post) || placeholderImg}
                          alt={post.title}
                          className="w-full carousel-img rounded-lg mb-2"
                          imageUrls={getPostImageWithFallbacks(post)}
                          onError={() => handleImageError(post._id || post.id)}
                        />
                        <span className="bg-red-600 text-white text-xs px-2 py-1 rounded mb-2 inline-block">
                          {getCategoryName(post.categoryIds?.[0], categories)}
                        </span>
                        <h3 className="text-gray-900 font-semibold text-sm mb-2 line-clamp-2">{post.title}</h3>
                        <div className="flex items-center text-gray-500 text-xs gap-2">
                          <span>{getAuthorName(post.authorId)}</span>
                          <span>•</span>
                          <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Infinite Loading - Additional Sections */}
          {(() => {
            let idx = 27;
            const sections = [];
           
            while (idx < posts.length) {
              // Two Column Layout
              const leftFeatured = posts[idx];
              const leftStacked = posts.slice(idx + 1, idx + 4);
              const rightFeatured = posts[idx + 4];
              const rightStacked = posts.slice(idx + 5, idx + 8);
              
              // Grid Layout
              const gridPosts = posts.slice(idx + 8, idx + 12);
              const sidebarPosts = posts.slice(idx + 12, idx + 16);

              if (leftFeatured || rightFeatured || gridPosts.length > 0) {
                sections.push(
                  <React.Fragment key={idx}>
                    {/* Two Column Layout */}
                    {(leftFeatured || rightFeatured) && (
                      <section className="max-w-7xl mx-auto px-4 py-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                          {/* Left Column */}
                          <div>
                            {leftFeatured && (
                              <Link href={getPostUrl(leftFeatured)}>
                                <div className="flex flex-col md:flex-row gap-6 mb-6 cursor-pointer hover:shadow-md transition-shadow">
                                  <LazyImage
                                    src={getPostImage(leftFeatured) || placeholderImg}
                                    alt={leftFeatured.title}
                                    className="w-full md:w-64 h-48 md:h-56 object-cover rounded-xl shadow"
                                    imageUrls={getPostImageWithFallbacks(leftFeatured)}
                                    onError={() => handleImageError(leftFeatured._id || leftFeatured.id)}
                                  />
                                  <div className="flex-1 flex flex-col justify-between">
                                    <div>
                                      <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded mb-2 inline-block">
                                        {getCategoryName(leftFeatured.categoryIds?.[0], categories)}
                                      </span>
                                      <h3 className="text-lg md:text-xl font-bold mb-2">{leftFeatured.title}</h3>
                                      <div className="flex items-center text-xs text-gray-500 mb-2 gap-2">
                                        <span>{getAuthorName(leftFeatured.authorId)}</span>
                                        <span className="text-gray-400">&#9679;</span>
                                        <span>{leftFeatured.createdAt ? new Date(leftFeatured.createdAt).toLocaleDateString() : ''}</span>
                                      </div>
                                      <p className="text-gray-600 text-sm line-clamp-2">{getExcerptFromContent(leftFeatured.content)}</p>
                                    </div>
                                  </div>
                                </div>
                              </Link>
                            )}
                            
                            <div className="flex flex-col gap-4">
                              {leftStacked.map((post, i) => (
                                <Link href={getPostUrl(post)} key={post._id || post.id || i}>
                                  <div className="flex gap-4 items-center cursor-pointer hover:bg-gray-50 p-2 rounded transition">
                                    <LazyImage
                                      src={getPostImage(post) || placeholderImg}
                                      alt={post.title}
                                      className="w-20 h-16 object-cover rounded-lg"
                                      imageUrls={getPostImageWithFallbacks(post)}
                                      onError={() => handleImageError(post._id || post.id)}
                                    />
                                    <div className="flex-1">
                                      <span className="bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded mb-1 inline-block">
                                        {getCategoryName(post.categoryIds?.[0], categories)}
                                      </span>
                                      <h4 className="font-semibold text-sm mb-1">{post.title}</h4>
                                      <div className="flex items-center text-xs text-gray-500 gap-2">
                                        <span>{getAuthorName(post.authorId)}</span>
                                        <span className="text-gray-400">&#9679;</span>
                                        <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
                                      </div>
                                    </div>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          </div>

                          {/* Right Column */}
                          <div>
                            {rightFeatured && (
                              <Link href={getPostUrl(rightFeatured)}>
                                <div className="flex flex-col md:flex-row gap-6 mb-6 cursor-pointer hover:shadow-md transition-shadow">
                                  <LazyImage
                                    src={getPostImage(rightFeatured) || placeholderImg}
                                    alt={rightFeatured.title}
                                    className="w-full md:w-64 h-48 md:h-56 object-cover rounded-xl shadow"
                                    imageUrls={getPostImageWithFallbacks(rightFeatured)}
                                    onError={() => handleImageError(rightFeatured._id || rightFeatured.id)}
                                  />
                                  <div className="flex-1 flex flex-col justify-between">
                                    <div>
                                      <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded mb-2 inline-block">
                                        {getCategoryName(rightFeatured.categoryIds?.[0], categories)}
                                      </span>
                                      <h3 className="text-lg md:text-xl font-bold mb-2">{rightFeatured.title}</h3>
                                      <div className="flex items-center text-xs text-gray-500 mb-2 gap-2">
                                        <span>{getAuthorName(rightFeatured.authorId)}</span>
                                        <span className="text-gray-400">&#9679;</span>
                                        <span>{rightFeatured.createdAt ? new Date(rightFeatured.createdAt).toLocaleDateString() : ''}</span>
                                      </div>
                                      <p className="text-gray-600 text-sm line-clamp-2">{getExcerptFromContent(rightFeatured.content)}</p>
                                    </div>
                                  </div>
                                </div>
                              </Link>
                            )}
                            
                            <div className="flex flex-col gap-4">
                              {rightStacked.map((post, i) => (
                                <Link href={getPostUrl(post)} key={post._id || post.id || i}>
                                  <div className="flex gap-4 items-center cursor-pointer hover:bg-gray-50 p-2 rounded transition">
                                    <LazyImage
                                      src={getPostImage(post) || placeholderImg}
                                      alt={post.title}
                                      className="w-20 h-16 object-cover rounded-lg"
                                      imageUrls={getPostImageWithFallbacks(post)}
                                      onError={() => handleImageError(post._id || post.id)}
                                    />
                                    <div className="flex-1">
                                      <span className="bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded mb-1 inline-block">
                                        {getCategoryName(post.categoryIds?.[0], categories)}
                                      </span>
                                      <h4 className="font-semibold text-sm mb-1">{post.title}</h4>
                                      <div className="flex items-center text-xs text-gray-500 gap-2">
                                        <span>{getAuthorName(post.authorId)}</span>
                                        <span className="text-gray-400">&#9679;</span>
                                        <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
                                      </div>
                                    </div>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          </div>
                        </div>
                      </section>
                    )}

                    {/* Grid Layout with Sidebar */}
                    {gridPosts.length > 0 && (
                      <section className="max-w-7xl mx-auto px-2 py-8">
                        <div className="flex gap-6 items-start">
                          <div className="flex-[2] p-8 rounded-xl min-h-[200px]">
                            <div className="grid grid-cols-2 gap-6">
                              {gridPosts.map((post, i) => (
                                <Link href={getPostUrl(post)} key={post._id || post.id || i}>
                                  <div className="bg-white rounded-lg p-4 cursor-pointer hover:shadow-md transition-shadow">
                                    <LazyImage
                                      src={getPostImage(post) || placeholderImg}
                                      alt={post.title}
                                      className="w-full object-cover rounded-lg mb-3"
                                      imageUrls={getPostImageWithFallbacks(post)}
                                      onError={() => handleImageError(post._id || post.id)}
                                    />
                                    <span className="bg-red-600 text-white text-xs px-2 py-1 rounded mb-2 inline-block">
                                      {getCategoryName(post.categoryIds?.[0], categories)}
                                    </span>
                                    <h3 className="text-gray-900 font-semibold text-sm mb-2 line-clamp-2">{post.title}</h3>
                                    <div className="flex items-center text-gray-500 text-xs gap-2">
                                      <span>{getAuthorName(post.authorId)}</span>
                                      <span>•</span>
                                      <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</span>
                                    </div>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          </div>
                          
                          <div className="flex-1 p-6 rounded-xl min-h-[200px] mt-6">
                            <div className="flex flex-col gap-4">
                              {sidebarPosts.map((post, i) => (
                                <RightColumnPostCard key={post._id || post.id || i} post={post} categories={categories} />
                              ))}
                            </div>
                          </div>
                        </div>
                      </section>
                    )}
                  </React.Fragment>
                );
              }
              idx += 16;
            }
            return sections;
          })()}

          {/* Loading Skeletons */}
          {isLoading && !searchQuery.trim() && (
            <div className="max-w-7xl mx-auto mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonPost key={i} />
              ))}
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="max-w-7xl mx-auto px-4 py-8 text-center">
              <div className="text-red-600 mb-4">Error: {error}</div>
              <Button onClick={() => window.location.reload()} variant="outline">
                Retry
              </Button>
            </div>
          )}
        </>
      )}

      {/* Sentinel for infinite scroll */}
      <div ref={loaderRef} className="h-px w-full" />

      
    </div>
  );
}