-- Listings carry what a product card needs: photos per colour for the hover
-- image, and sizes with stock for quick add.
create or replace function public.search_products(
  p_department text default null, p_category text default null, p_query text default null,
  p_colors text[] default null, p_sizes text[] default null,
  p_min int default null, p_max int default null, p_sale boolean default false,
  p_featured boolean default false, p_sort text default 'newest',
  p_limit int default 24, p_offset int default 0
) returns jsonb
language sql stable set search_path = '' as $$
  with hits as (
    select p.*, c.name as category_name
      from public.products p
      left join public.categories c on c.id = p.category_id
     where p.status = 'active'
       and (p_department is null or p.department::text = p_department or p.department = 'unisex')
       and (p_category is null or c.slug = p_category)
       and (p_query is null or not exists (
             select 1 from unnest(string_to_array(lower(trim(p_query)), ' ')) w
              where position(w in lower(concat_ws(' ', p.name, c.name, p.fabric, p.description,
                (select string_agg(distinct x.color, ' ') from public.product_variants x where x.product_id = p.id)))) = 0))
       and ((p_colors is null and p_sizes is null) or exists (
             select 1 from public.product_variants v
              where v.product_id = p.id and v.stock > 0
                and (p_colors is null or v.color = any (p_colors))
                and (p_sizes is null or v.size = any (p_sizes))))
       and (p_min is null or p.price >= p_min)
       and (p_max is null or p.price <= p_max)
       and (not p_sale or p.compare_at_price is not null)
       and (not p_featured or p.is_featured)
  ), page as (
    select * from hits
     order by case when p_sort = 'price-asc' then price end asc,
              case when p_sort = 'price-desc' then price end desc,
              created_at desc, id
     limit least(p_limit, 60) offset p_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from hits),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'slug', p.slug, 'name', p.name, 'department', p.department,
      'category', p.category_name, 'price', p.price, 'compare_at_price', p.compare_at_price,
      'is_new', p.created_at > now() - interval '21 days',
      'in_stock', exists (select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0),
      'colors', coalesce((select jsonb_agg(jsonb_build_object('name', g.color, 'hex', g.hex, 'images',
                  coalesce((select jsonb_agg(m.url order by m.position) from public.product_images m
                             where m.product_id = p.id and (m.color = g.color or m.color is null)), '[]'::jsonb)) order by g.pos)
                from (select v.color, min(v.color_hex) as hex, min(v.position) as pos
                        from public.product_variants v where v.product_id = p.id group by v.color) g), '[]'::jsonb),
      'variants', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'color', v.color, 'size', v.size,
                    'stock', v.stock, 'price', v.price) order by v.position)
                  from public.product_variants v where v.product_id = p.id), '[]'::jsonb)
    ) order by case when p_sort = 'price-asc' then p.price end asc,
               case when p_sort = 'price-desc' then p.price end desc,
               p.created_at desc, p.id) from page p), '[]'::jsonb))
$$;
