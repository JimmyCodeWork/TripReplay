using System.Net.Http;

namespace TripReplay.Windows;

/// <summary>
/// Opens map short links, such as maps.app.goo.gl, for the page, which cannot follow them itself
/// across sites: a request to the link's service, which answers with the full link it leads to
/// (docs/adr/0018-network-prompts-and-short-links.md). Only the short-link hosts of the map
/// services are requested, and only after the user agreed in the page.
/// </summary>
internal static class ShortLinks
{
    private static readonly string[] Hosts = ["maps.app.goo.gl", "goo.gl", "g.co", "maps.apple"];

    private static readonly HttpClient Client = new(new HttpClientHandler { AllowAutoRedirect = true, MaxAutomaticRedirections = 10 })
    {
        Timeout = TimeSpan.FromSeconds(15),
    };

    /// <summary>Whether <paramref name="url"/> is a short link this class may open.</summary>
    internal static bool IsShortLink(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var parsed)
        && parsed.Scheme == Uri.UriSchemeHttps
        && Array.Exists(Hosts, host => string.Equals(parsed.Host, host, StringComparison.OrdinalIgnoreCase));

    /// <summary>The full link a short link leads to, or null when it is not a short link or cannot be opened.</summary>
    internal static async Task<string?> OpenAsync(string url)
    {
        if (!IsShortLink(url)) return null;
        try
        {
            using var response = await Client.GetAsync(url, HttpCompletionOption.ResponseHeadersRead);
            return response.RequestMessage?.RequestUri?.AbsoluteUri;
        }
        catch (HttpRequestException)
        {
            return null;
        }
        catch (TaskCanceledException)
        {
            return null;
        }
    }
}
