'use client';

import {useState, useEffect} from 'react';
import { FaFacebookF, FaInstagram, FaXTwitter } from 'react-icons/fa6';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Category } from '../../types/post';

export default function Footer() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [footerContent, setFooterContent] = useState('');
  const [footerLoading, setFooterLoading] = useState(true);
  const [latestNews, setLatestNews] = useState<any[]>([]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const data = await api.get('/categories');
        setCategories(data);
      } catch (err) {
        setCategories([]);
      }
    };
    
    const fetchLatestNews = async () => {
      try {
        const data = await api.get('/posts?page=1&limit=10');
        // Get latest 2 published posts
        const publishedPosts = Array.isArray(data) ? data : (data?.data || []);
        const latest = publishedPosts
          .filter((post: any) => post.status === 'published')
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 2);
        setLatestNews(latest);
      } catch (err) {
        setLatestNews([]);
      }
    };
    
    // Fetch footer content
    const fetchFooter = async () => {
      setFooterLoading(true);
      try {
        const data = await api.get('/settings/footer');
        setFooterContent(data.footerContent || '');
      } catch (err) {
        setFooterContent('');
      } finally {
        setFooterLoading(false);
      }
    };
    
    fetchCategories();
    fetchLatestNews();
    fetchFooter();
  }, []);

  // Helper to build category tree
  function buildCategoryTree(categories: Category[], parentId: string | null = null): (Category & { children: ReturnType<typeof buildCategoryTree> })[] {
    return categories
      .filter(cat => cat.parentId === parentId)
      .map(cat => ({
        ...cat,
        children: buildCategoryTree(categories, cat._id),
      }));
  }
  const categoryTree = buildCategoryTree(categories);

  return (
    <footer className="bg-red-600 border-t border-red-500 mt-16">
      {/* Top Row: Company Name and Nav */}
      <div className="max-w-7xl mx-auto px-4 pt-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <span className="text-4xl font-extrabold font-serif text-white">Handicap Internatioanl</span>
                      <nav className="flex flex-wrap gap-3 sm:gap-6 md:gap-8 font-semibold text-base">
            <a href="#" className="hover:underline text-red-100 hover:text-white whitespace-nowrap">About Us</a>
            <a href="#" className="hover:underline text-red-100 hover:text-white whitespace-nowrap">Contact</a>
            <Link href="/pricing" className="hover:underline text-red-100 hover:text-white whitespace-nowrap">Pricing</Link>
            <a href="#" className="hover:underline text-red-100 hover:text-white whitespace-nowrap">Privacy Policy</a>
        </nav>
        </div>
      </div>
      <div className="border-b border-white w-full mt-2 mb-8"></div>
      {/* Main Footer Content */}
      <div className="max-w-7xl mx-auto px-4 pb-8">
        {/* First Row: About Us and Subscribe */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-8">
          {/* About Us */}
          <div className="lg:col-span-2">
            <h3 className="font-bold text-xl mb-2 text-white">About Us</h3>
            <p className="text-sm text-red-100 mb-6">
              {footerLoading
                ? 'Loading...'
                : (footerContent || 'CRM is a professional news platform. We provide only interesting content that you will enjoy. We strive to deliver the best news, focusing on reliability and the latest updates in the US and worldwide.')}
            </p>
            <div className="flex gap-4 text-2xl text-red-200">
              <a href="#" className="hover:text-white transition"><FaFacebookF /></a>
              <a href="#" className="hover:text-white transition"><FaInstagram /></a>
              <a href="#" className="hover:text-white transition"><FaXTwitter /></a>
            </div>
          </div>
          
          {/* Subscribe */}
          <div>
            <h3 className="font-bold text-xl mb-2 text-white">The Latest<br/>Subscribe</h3>
            <form className="mb-3">
              <input type="email" placeholder="E-mail address" className="w-full border border-red-400 bg-red-700 text-white rounded px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-white placeholder-red-200" />
              <button type="submit" className="w-full bg-white text-red-600 font-bold py-2 rounded flex items-center justify-center gap-2 hover:bg-red-50 transition">I WANT IN <span aria-hidden>→</span></button>
            </form>
            <label className="flex items-center gap-2 text-xs text-red-100">
              <input type="checkbox" className="accent-white" />
              I have read and accept the <a href="#" className="text-white underline ml-1">Privacy Policy</a>.
            </label>
          </div>
          
          {/* Latest News */}
          <div>
            <h3 className="font-bold text-xl mb-2 text-white">Latest News</h3>
            <ul className="space-y-4">
              {latestNews.length > 0 ? (
                latestNews.map((post, i) => (
                  <li key={post._id || post.id || i}>
                    <Link href={`/${post.slug}`} className="block font-bold text-red-100 hover:underline underline-offset-2 transition-all mb-1 hover:text-white">
                      {post.title}
                    </Link>
                    <div className="text-xs uppercase text-red-200 font-semibold mb-0.5">
                      {post.categoryIds && post.categoryIds.length > 0 ? (
                        typeof post.categoryIds[0] === 'string' 
                          ? categories.find(cat => cat._id === post.categoryIds[0])?.name?.toUpperCase() || 'NEWS'
                          : post.categoryIds[0]?.name?.toUpperCase() || 'NEWS'
                      ) : 'NEWS'} 
                      <span className="normal-case font-normal text-red-300 ml-2">
                        {new Date(post.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </li>
                ))
              ) : (
                <li className="text-red-300">No recent news available</li>
              )}
            </ul>
          </div>
        </div>
        
        {/* Second Row: Categories - Full Width */}
        {categories.length > 0 && (
          <div className="border-t border-red-500 pt-8">
            <h3 className="font-bold text-xl mb-4 text-white">Categories</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
              {categoryTree.map(cat => (
                <div key={cat._id} className="space-y-2">
                  <Link href={`/${cat.slug}`} className="hover:underline font-semibold text-red-100 hover:text-white block">
                    {cat.name}
                  </Link>
                  {cat.children.length > 0 && (
                    <ul className="space-y-1">
                      {cat.children.map(sub => (
                        <li key={sub._id}>
                          <Link href={`/${cat.slug}/${sub.slug}`} className="hover:underline text-sm text-red-200 hover:text-white block">
                            {sub.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {/* Bottom Bar */}
      <div className="border-t border-red-500 py-4 bg-red-700">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-red-200">
          &copy; {new Date().getFullYear()} News Morgen. All rights reserved. NewsMorgen.com participates in the Amazon Services LLC Associates Program, an affiliate advertising program designed to provide a means for sites to earn advertising fees by advertising and linking to Amazon.com.
        </div>
      </div>
    </footer>
  );
} 