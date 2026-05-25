(function () {
  var TOKEN_KEY = "social_token";

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function setToken(t) {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  }

  function api(path, options) {
    options = options || {};
    var headers = options.headers || {};
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
    var token = getToken();
    if (token) headers["Authorization"] = "Bearer " + token;
    return fetch("/api" + path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = {};
        try {
          data = text ? JSON.parse(text) : {};
        } catch (ignore) {}
        if (!res.ok) throw new Error(data.error || res.statusText || "Request failed");
        return data;
      });
    });
  }

  function escapeHtml(s) {
    if (!s) return "";
    var div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }

  function formatPostDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
    var h = d.getHours();
    var am = h >= 12 ? "pm" : "am";
    h = h % 12;
    if (h === 0) h = 12;
    var m = d.getMinutes();
    var pad = m < 10 ? "0" + m : "" + m;
    return months[d.getMonth()] + " " + d.getDate() + " " + d.getFullYear() + ", " + h + ":" + pad + " " + am;
  }

  function formatCount(n) {
    if (n >= 1000) return Math.round(n / 100) / 10 + "k";
    return String(n);
  }

  function updateNavUser(user) {
    var imgs = document.querySelectorAll(".nav-user-icon img, .settings-menu .setting-menu-inner .user-profile:first-of-type img");
    var nameEl = document.querySelector(".settings-menu .setting-menu-inner .user-profile:first-of-type p");
    var profileLink = document.querySelector(".settings-menu .setting-menu-inner .user-profile:first-of-type a");
    if (user && user.avatar_url) {
      imgs.forEach(function (img) {
        img.src = user.avatar_url;
      });
    }
    if (user && nameEl) nameEl.textContent = user.display_name;
    if (user && profileLink) {
      profileLink.href = "profile.html?id=" + user.id;
    }
  }

  function setFollowButtonLabel(btn, following) {
    if (!btn) return;
    btn.innerHTML =
      '<img src="images/add-friends.png" alt=""> ' + (following ? "Unfollow" : "Follow");
  }

  function bindLogout() {
    var links = document.querySelectorAll(".setting-links a");
    links.forEach(function (a) {
      if (a.textContent.indexOf("Logout") !== -1) {
        a.addEventListener("click", function (e) {
          e.preventDefault();
          setToken(null);
          window.location.href = "login.html";
        });
      }
    });
  }

  function renderPostCard(post, mount) {
    var el = document.createElement("div");
    el.className = "post-container";
    el.dataset.postId = post.id;
    var likeIcon = post.liked_by_me ? "images/like-blue.png" : "images/like.png";
    var imgBlock = post.image_url
      ? '<img src="' + escapeHtml(post.image_url) + '" class="post-img" alt="">'
      : "";
    el.innerHTML =
      '<div class="post-row">' +
      '<div class="user-profile">' +
      '<img src="' + escapeHtml(post.author.avatar_url || "images/profile-picture.png") + '" alt="">' +
      "<div>" +
      "<p>" +
      escapeHtml(post.author.display_name) +
      "</p>" +
      "<span>" +
      escapeHtml(formatPostDate(post.created_at)) +
      "</span>" +
      "</div>" +
      "</div>" +
      '<a href="profile.html?id=' +
      post.user_id +
      '" aria-label="Post menu"><i class="fas fa-ellipsis-v"></i></a>' +
      "</div>" +
      '<p class="post-text">' +
      escapeHtml(post.content) +
      ' <a href="profile.html?id=' +
      post.user_id +
      '">View profile</a></p>' +
      imgBlock +
      '<div class="post-row">' +
      '<div class="activity-icons">' +
      '<div class="post-like-btn" role="button" tabindex="0" data-post-id="' +
      post.id +
      '"><img src="' +
      likeIcon +
      '" alt=""> <span class="like-count">' +
      formatCount(post.like_count) +
      "</span></div>" +
      '<div class="post-comments-toggle" role="button" tabindex="0" data-post-id="' +
      post.id +
      '"><img src="images/comments.png" alt=""> <span class="comment-count">' +
      post.comment_count +
      "</span></div>" +
      '<div><img src="images/share.png" alt=""> 0</div>' +
      "</div>" +
      '<div class="post-profile-icon">' +
      '<img src="' +
      escapeHtml(post.author.avatar_url || "images/profile-picture.png") +
      '" alt=""> <i class="fas fa-caret-down"></i>' +
      "</div>" +
      "</div>" +
      '<div class="post-comments-block" hidden>' +
      '<ul class="post-comments-list"></ul>' +
      '<div class="post-comment-form">' +
      '<input type="text" class="post-comment-input" placeholder="Write a comment..." aria-label="Comment">' +
      '<button type="button" class="post-comment-submit">Reply</button>' +
      "</div>" +
      "</div>";

    mount.appendChild(el);

    var likeBtn = el.querySelector(".post-like-btn");
    likeBtn.addEventListener("click", function () {
      if (!getToken()) {
        window.location.href = "login.html";
        return;
      }
      var method = post.liked_by_me ? "DELETE" : "POST";
      api("/posts/" + post.id + "/like", { method: method })
        .then(function (data) {
          post.liked_by_me = data.liked;
          post.like_count = data.like_count;
          likeBtn.querySelector("img").src = post.liked_by_me ? "images/like-blue.png" : "images/like.png";
          likeBtn.querySelector(".like-count").textContent = formatCount(post.like_count);
        })
        .catch(function (err) {
          alert(err.message);
        });
    });

    var toggle = el.querySelector(".post-comments-toggle");
    var block = el.querySelector(".post-comments-block");
    var list = el.querySelector(".post-comments-list");
    var input = el.querySelector(".post-comment-input");
    var submitBtn = el.querySelector(".post-comment-submit");

    function loadComments() {
      api("/posts/" + post.id + "/comments")
        .then(function (data) {
          list.innerHTML = "";
          data.comments.forEach(function (c) {
            var li = document.createElement("li");
            li.className = "post-comment-item";
            li.innerHTML =
              '<img src="' +
              escapeHtml(c.avatar_url || "images/profile-picture.png") +
              '" alt=""><div><strong>' +
              escapeHtml(c.display_name) +
              "</strong> " +
              escapeHtml(c.content) +
              "</div>";
            list.appendChild(li);
          });
        })
        .catch(function () {});
    }

    toggle.addEventListener("click", function () {
      var open = !block.hidden;
      block.hidden = open;
      if (!open) loadComments();
    });

    submitBtn.addEventListener("click", function () {
      if (!getToken()) {
        window.location.href = "login.html";
        return;
      }
      var text = (input.value || "").trim();
      if (!text) return;
      api("/posts/" + post.id + "/comments", { method: "POST", body: { content: text } })
        .then(function () {
          input.value = "";
          post.comment_count += 1;
          toggle.querySelector(".comment-count").textContent = post.comment_count;
          loadComments();
        })
        .catch(function (err) {
          alert(err.message);
        });
    });
  }

  function initFeedPage() {
    var mount = document.getElementById("posts-mount");
    var loadMore = document.querySelector(".load-more-btn");
    if (!mount) return;

    var offset = 0;
    var limit = 10;
    var loading = false;

    function loadPosts(append) {
      if (loading) return;
      loading = true;
      api("/posts?limit=" + limit + "&offset=" + offset)
        .then(function (data) {
          if (!append) mount.innerHTML = "";
          data.posts.forEach(function (p) {
            renderPostCard(p, mount);
          });
          offset += data.posts.length;
          if (loadMore) loadMore.style.display = data.posts.length < limit ? "none" : "block";
        })
        .catch(function (err) {
          mount.innerHTML = '<p class="api-error">' + escapeHtml(err.message) + "</p>";
        })
        .then(function () {
          loading = false;
        });
    }

    loadPosts(false);

    if (loadMore) {
      loadMore.addEventListener("click", function () {
        loadPosts(true);
      });
    }

    var ta = document.querySelector(".main-content .write-post-container textarea");
    var btn = document.getElementById("btn-publish-post");
    var imgInput = document.getElementById("post-image-url");
    if (btn && ta) {
      btn.addEventListener("click", function () {
        if (!getToken()) {
          window.location.href = "login.html";
          return;
        }
        var content = (ta.value || "").trim();
        if (!content) return;
        var body = { content: content };
        if (imgInput && imgInput.value.trim()) body.image_url = imgInput.value.trim();
        api("/posts", { method: "POST", body: body })
          .then(function () {
            ta.value = "";
            if (imgInput) imgInput.value = "";
            offset = 0;
            loadPosts(false);
          })
          .catch(function (err) {
            alert(err.message);
          });
      });
    }

    api("/auth/me").then(function (d) {
      updateNavUser(d.user);
      var writeName = document.querySelector(".main-content .write-post-container .user-profile p");
      if (writeName) writeName.textContent = d.user.display_name;
      var writeImg = document.querySelector(".main-content .write-post-container .user-profile img");
      if (writeImg && d.user.avatar_url) writeImg.src = d.user.avatar_url;
    }).catch(function () {});

    bindLogout();
  }

  function initProfilePage() {
    var params = new URLSearchParams(window.location.search);
    var mount = document.getElementById("profile-posts-mount");
    var followBtn = document.getElementById("btn-follow");

    function profileId() {
      var q = params.get("id");
      if (q) return Number(q);
      return null;
    }

    function loadMeThenUser() {
      return api("/auth/me")
        .then(function (d) {
          return d.user;
        })
        .catch(function () {
          return null;
        })
        .then(function (me) {
          var id = profileId();
          if (!id && me) id = me.id;
          if (!id) {
            window.location.href = "login.html";
            return null;
          }
          return { me: me, id: id };
        });
    }

    loadMeThenUser().then(function (ctx) {
      if (!ctx) return;
      var id = ctx.id;
      var me = ctx.me;

      api("/users/" + id)
        .then(function (data) {
          var u = data.user;
          var nameEl = document.getElementById("profile-display-name");
          var subEl = document.getElementById("profile-subline");
          var avatar = document.getElementById("profile-avatar");
          var cover = document.getElementById("profile-cover");
          var bio = document.getElementById("profile-bio-text");
          if (nameEl) nameEl.textContent = u.display_name;
          if (subEl) subEl.textContent = data.follower_count + " followers · " + data.following_count + " following";
          if (avatar && u.avatar_url) avatar.src = u.avatar_url;
          if (cover && u.cover_url) cover.src = u.cover_url;
          if (bio) bio.textContent = u.bio || "";

          function setAboutLi(li, text) {
            if (!li) return;
            var img = li.querySelector("img");
            var clone = img ? img.cloneNode(true) : null;
            li.textContent = "";
            if (clone) li.appendChild(clone);
            li.appendChild(document.createTextNode(text || "—"));
          }
          setAboutLi(document.querySelector("#profile-about-list li:nth-child(1)"), u.job);
          setAboutLi(document.querySelector("#profile-about-list li:nth-child(2)"), u.study);
          setAboutLi(document.querySelector("#profile-about-list li:nth-child(3)"), u.location);
          setAboutLi(document.querySelector("#profile-about-list li:nth-child(4)"), u.hometown);

          if (me && me.id === id) {
            var wp = document.querySelector(".profile-container .write-post-container .user-profile p");
            var wimg = document.querySelector(".profile-container .write-post-container .user-profile img");
            if (wp) wp.textContent = me.display_name;
            if (wimg && me.avatar_url) wimg.src = me.avatar_url;
          }

          if (followBtn && me && me.id !== id) {
            followBtn.style.display = "inline-flex";
            setFollowButtonLabel(followBtn, data.following_them);
            followBtn.onclick = function () {
              if (!getToken()) {
                window.location.href = "login.html";
                return;
              }
              var method = data.following_them ? "DELETE" : "POST";
              fetch("/api/users/" + id + "/follow", {
                method: method,
                headers: { Authorization: "Bearer " + getToken() },
              })
                .then(function (r) {
                  return r.json().then(function (j) {
                    if (!r.ok) throw new Error(j.error);
                    return j;
                  });
                })
                .then(function () {
                  data.following_them = !data.following_them;
                  setFollowButtonLabel(followBtn, data.following_them);
                  return api("/users/" + id);
                })
                .then(function (fresh) {
                  if (subEl) subEl.textContent = fresh.follower_count + " followers · " + fresh.following_count + " following";
                })
                .catch(function (e) {
                  alert(e.message);
                });
            };
          } else if (followBtn) {
            followBtn.style.display = "none";
          }

          api("/users/" + id + "/followers?limit=6")
            .then(function (fr) {
              var box = document.getElementById("profile-friends-box");
              if (!box) return;
              box.innerHTML = "";
              fr.followers.forEach(function (f) {
                var div = document.createElement("div");
                div.innerHTML =
                  '<a href="profile.html?id=' +
                  f.id +
                  '"><img src="' +
                  escapeHtml(f.avatar_url || "images/profile-picture.png") +
                  '" alt=""><p>' +
                  escapeHtml(f.display_name) +
                  "</p></a>";
                box.appendChild(div);
              });
            })
            .catch(function () {});
        })
        .catch(function (err) {
          if (mount) mount.innerHTML = '<p class="api-error">' + escapeHtml(err.message) + "</p>";
        });

      if (mount) {
        api("/posts?user_id=" + id + "&limit=50&offset=0")
          .then(function (data) {
            mount.innerHTML = "";
            data.posts.forEach(function (p) {
              renderPostCard(p, mount);
            });
          })
          .catch(function () {});
      }

      var ta = document.querySelector(".profile-container .write-post-container textarea");
      var btn = document.getElementById("btn-publish-post-profile");
      var imgInput = document.getElementById("post-image-url-profile");
      if (btn && ta && me && me.id === id) {
        btn.addEventListener("click", function () {
          if (!getToken()) {
            window.location.href = "login.html";
            return;
          }
          var content = (ta.value || "").trim();
          if (!content) return;
          var body = { content: content };
          if (imgInput && imgInput.value.trim()) body.image_url = imgInput.value.trim();
          api("/posts", { method: "POST", body: body })
            .then(function () {
              ta.value = "";
              if (imgInput) imgInput.value = "";
              return api("/posts?user_id=" + id + "&limit=50&offset=0");
            })
            .then(function (data) {
              mount.innerHTML = "";
              data.posts.forEach(function (p) {
                renderPostCard(p, mount);
              });
            })
            .catch(function (err) {
              alert(err.message);
            });
        });
      } else if (ta && btn && me && me.id !== id) {
        var wrap = document.querySelector(".profile-container .write-post-container");
        if (wrap) wrap.style.display = "none";
      }

      api("/auth/me")
        .then(function (d) {
          updateNavUser(d.user);
        })
        .catch(function () {});

      bindLogout();
    });
  }

  var app = document.body.getAttribute("data-app");
  if (app === "feed") initFeedPage();
  else if (app === "profile") initProfilePage();
})();
