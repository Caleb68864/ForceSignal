using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace ForceSignal.Api.Tests;

public sealed class StartMatchEndpointTests
{
    [Fact]
    public async Task Test11_EndpointStartsTheBattleForTheHost()
    {
        var service = new InMemoryMatchService();
        using var factory = Factory(service);
        using var client = factory.CreateClient();
        var (matchId, host, guest) = await CreateReadyTable(client, service, guestReady: true);
        Assert.Equal("FleetSetup", service.GetSnapshot(matchId).Phase);
        using var response = await client.PostAsJsonAsync($"/api/matches/{matchId}/start", new StartMatchRequest(host));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var snapshot = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
        Assert.Equal("OrderEntry", snapshot.RootElement.GetProperty("phase").GetString());
    }

    [Fact]
    public async Task Test12_EndpointRefusesAGuestAndAnUnreadyTable()
    {
        var service = new InMemoryMatchService();
        using var factory = Factory(service);
        using var client = factory.CreateClient();
        var (matchId, host, guest) = await CreateReadyTable(client, service, guestReady: false);
        using var guestResponse = await client.PostAsJsonAsync($"/api/matches/{matchId}/start", new StartMatchRequest(guest));
        Assert.Equal(HttpStatusCode.Forbidden, guestResponse.StatusCode);
        using var hostResponse = await client.PostAsJsonAsync($"/api/matches/{matchId}/start", new StartMatchRequest(host));
        Assert.Equal(HttpStatusCode.BadRequest, hostResponse.StatusCode);
        Assert.Contains("Red", await hostResponse.Content.ReadAsStringAsync(), StringComparison.Ordinal);
    }

    private static WebApplicationFactory<Program> Factory(InMemoryMatchService service) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureTestServices(services =>
            {
                services.Remove(services.Single(d => d.ServiceType == typeof(IMatchService)));
                services.AddSingleton<IMatchService>(service);
            });
        });

    private static async Task<(Guid MatchId, string Host, string Guest)> CreateReadyTable(HttpClient client, InMemoryMatchService service, bool guestReady)
    {
        var created = service.CreateMatch(new CreateMatchRequest("Blue Admiral", "Endpoint Start", Rules: TestRules.Invented));
        var joined = service.JoinMatch(new JoinMatchRequest(created.JoinCode, "Red Admiral"));
        var blueFleet = service.CreateFleet(created.MatchId, new CreateFleetRequest(created.ParticipantToken, "Blue", null)).Fleets.Single(f => f.OwnerParticipantId == created.ParticipantId);
        var redFleet = service.CreateFleet(created.MatchId, new CreateFleetRequest(joined.ParticipantToken, "Red", null)).Fleets.Single(f => f.OwnerParticipantId == joined.ParticipantId);
        // Invented fixture values; no game numbers are supplied by this test.
        service.CreateShip(blueFleet.Id, new CreateShipRequest(created.ParticipantToken, "Blue Ship", "Test", 0, 0, 6, 10, 0));
        service.CreateShip(redFleet.Id, new CreateShipRequest(joined.ParticipantToken, "Red Ship", "Test", 0, 0, 6, 10, 0));
        await SetReady(client, created.MatchId, created.ParticipantToken);
        if (guestReady) await SetReady(client, created.MatchId, joined.ParticipantToken);
        return (created.MatchId, created.ParticipantToken, joined.ParticipantToken);
    }

    private static async Task SetReady(HttpClient client, Guid matchId, string token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/matches/{matchId}/participants/me/ready")
        {
            Content = JsonContent.Create(new ReadyRequest(true)),
        };
        request.Headers.Add("X-Participant-Token", token);
        using var response = await client.SendAsync(request);
        response.EnsureSuccessStatusCode();
    }
}
