---
layout: page
title: Blog
permalink: /blog/
---

{% if site.posts.size == 0 %}
No posts yet.
{% else %}
<ul class="post-list">
  {% for post in site.posts %}
  <li>
    <span class="post-date">{{ post.date | date: "%-d %b %Y" }}</span>
    <a href="{{ post.url | relative_url }}">{{ post.title }}</a>
  </li>
  {% endfor %}
</ul>
{% endif %}
