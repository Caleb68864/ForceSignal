using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using ForceSignal.Domain.Rules;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace ForceSignal.Api.Tests;

public sealed class FlowFlipEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task Test08_TheReadyRouteNoLongerStartsTheBattle()
    {
        var t = Table.Create();
        using var client = t.Factory().CreateClient();
        await t.Ready(client, t.Host);
        await t.Ready(client, t.Guest);
        Assert.Equal("FleetSetup", t.Service.GetSnapshot(t.Id).Phase);
        using var started = await client.PostAsJsonAsync($"/api/matches/{t.Id}/start", new StartMatchRequest(t.Host));
        Assert.Equal(HttpStatusCode.OK, started.StatusCode);
        using var body = await JsonDocument.ParseAsync(await started.Content.ReadAsStreamAsync());
        Assert.Equal("OrderEntry", body.RootElement.GetProperty("phase").GetString());
    }

    [Fact]
    public async Task Test09_TheReadyRouteRefusesAfterStart()
    {
        var t = Table.Create();
        using var client = t.Factory().CreateClient();
        await t.Ready(client, t.Host); await t.Ready(client, t.Guest);
        using var started = await client.PostAsJsonAsync($"/api/matches/{t.Id}/start", new StartMatchRequest(t.Host));
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/matches/{t.Id}/participants/me/ready") { Content = JsonContent.Create(new ReadyRequest(true)) };
        request.Headers.Add("X-Participant-Token", t.Guest);
        using var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("fleet setup", await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Test10_RevealOverHttpEndsInFiring()
    {
        var t = Table.Create();
        using var client = t.Factory().CreateClient();
        await t.Ready(client, t.Host); await t.Ready(client, t.Guest);
        using var started = await client.PostAsJsonAsync($"/api/matches/{t.Id}/start", new StartMatchRequest(t.Host));
        var order = new MovementOrder(0, 0, TurnDirection.None);
        foreach (var (token, ship, salt) in new[] { (t.Host, t.Blue, "invented-blue"), (t.Guest, t.Red, "invented-red") })
        {
            using var locked = await client.PostAsJsonAsync($"/api/matches/{t.Id}/turns/current/orders/commit", new CommitOrderRequest(token, ship, order, salt), JsonOptions);
            Assert.Equal(HttpStatusCode.OK, locked.StatusCode);
        }
        using var first = await client.PostAsJsonAsync($"/api/matches/{t.Id}/turns/current/orders/reveal", new RevealOrderRequest(t.Host, t.Blue, order, "invented-blue"), JsonOptions);
        using var last = await client.PostAsJsonAsync($"/api/matches/{t.Id}/turns/current/orders/reveal", new RevealOrderRequest(t.Guest, t.Red, order, "invented-red"), JsonOptions);
        using var body = await JsonDocument.ParseAsync(await last.Content.ReadAsStreamAsync());
        Assert.Equal("Firing", body.RootElement.GetProperty("phase").GetString());
    }

    private sealed record Table(InMemoryMatchService Service, Guid Id, string Host, string Guest, Guid Blue, Guid Red)
    {
        public static Table Create()
        {
            var service = new InMemoryMatchService(_ => 4);
            var host = service.CreateMatch(new CreateMatchRequest("Blue", "Flow API", Rules: TestRules.Invented));
            var guest = service.JoinMatch(new JoinMatchRequest(host.JoinCode, "Red"));
            var bf = service.CreateFleet(host.MatchId, new CreateFleetRequest(host.ParticipantToken, "Blue", null)).Fleets.Single(f => f.OwnerParticipantId == host.ParticipantId);
            var rf = service.CreateFleet(host.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Red", null)).Fleets.Single(f => f.OwnerParticipantId == guest.ParticipantId);
            // Invented fixture values exercise phase flow only.
            var blue = service.CreateShip(bf.Id, new CreateShipRequest(host.ParticipantToken, "Blue ship", "Test", 0, 0, 4, 8, 0)).Ships.Single(s => s.Name == "Blue ship");
            var red = service.CreateShip(rf.Id, new CreateShipRequest(guest.ParticipantToken, "Red ship", "Test", 0, 0, 4, 8, 0)).Ships.Single(s => s.Name == "Red ship");
            return new Table(service, host.MatchId, host.ParticipantToken, guest.ParticipantToken, blue.Id, red.Id);
        }

        public WebApplicationFactory<Program> Factory() => new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureTestServices(services =>
            {
                services.Remove(services.Single(d => d.ServiceType == typeof(IMatchService)));
                services.AddSingleton<IMatchService>(Service);
            });
        });

        public async Task Ready(HttpClient client, string token)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/matches/{Id}/participants/me/ready") { Content = JsonContent.Create(new ReadyRequest(true)) };
            request.Headers.Add("X-Participant-Token", token);
            using var response = await client.SendAsync(request);
            response.EnsureSuccessStatusCode();
        }
    }
}
