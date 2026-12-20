# The gokan-srs app's routing, on the distribution's default behavior: a path naming no file (its
# last segment has no extension: /, /vocab/123, /settings) is one of the app's routes and gets the
# app's shell, /index.html; a path naming a file is that file, and a missing one is a real 404.
#
# The app's two public pages are the exception (issue #351): its build writes each one a file of
# its own, with its description, canonical and <h1> in the HTML for crawlers and link previews that
# run no JavaScript, so / is /home.html and /about (or /about/) is /about.html. The same map is
# the deploy's SITES.srs.pages (packages/deploy/src/deployManifest.ts), which a test holds equal
# to the one below.
#
# This replaces the distribution-wide custom_error_response (403 and 404 -> /index.html at 200),
# which also answered for the dictionary: its server's 404 page, and a missing /dataset/ file,
# came back as the app's shell at 200. A function on the default behavior touches only what that
# behavior serves; /dictionary/* and /audio/* have their own.
#
# /dictionary itself (no slash) is not matched by /dictionary/*: it is sent there.

variable "name" {
  type = string
}

resource "aws_cloudfront_function" "spa_fallback" {
  name    = var.name
  runtime = "cloudfront-js-2.0"
  comment = "App routes get /index.html, its public pages their own; files are served as they are"
  publish = true

  code = <<-EOT
    function handler(event) {
      var request = event.request;
      var uri = request.uri;
      var pages = { '/': '/home.html', '/about': '/about.html', '/about/': '/about.html' };

      if (uri === '/dictionary') {
        return { statusCode: 301, statusDescription: 'Moved Permanently', headers: { location: { value: '/dictionary/' } } };
      }
      if (pages.hasOwnProperty(uri)) {
        request.uri = pages[uri];
      } else if (uri.split('/').pop().indexOf('.') === -1) {
        request.uri = '/index.html';
      }
      return request;
    }
  EOT
}

output "arn" {
  value = aws_cloudfront_function.spa_fallback.arn
}
