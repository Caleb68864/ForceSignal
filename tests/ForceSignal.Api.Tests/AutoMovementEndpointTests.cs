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

namespace ForceSignal.Api.Tests;

public sealed class AutoMovementEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task Test11_LastRevealOverHttpReturnsAFiringSnapshot()
    {
        var table = Table.Create();
        using var factory = table.Factory();
        using var client = factory.CreateClient();
        await table.LockThroughHttp(client);
        await table.RevealThroughHttp(client, table.OwnerToken, table.BlueShip, "invented-blue-salt");
        var response = await table.RevealThroughHttp(client, table.GuestToken, table.RedShip, "invented-red-salt");
        response.EnsureSuccessStatusCode();
        var snapshot = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        Assert.Equal("Firing", snapshot.GetProperty("phase").GetString());
        Assert.Equal(2, snapshot.GetProperty("movementResults").GetArrayLength());
    }

    [Fact]
    public async Task Test12_GuestAdvanceOfAFinishedFiringPhaseOverHttp()
    {
        var table = Table.Create();
        using var factory = table.Factory();
        using var client = factory.CreateClient();
        await table.LockThroughHttp(client);
        await table.RevealThroughHttp(client, table.OwnerToken, table.BlueShip, "invented-blue-salt");
        (await table.RevealThroughHttp(client, table.GuestToken, table.RedShip, "invented-red-salt")).EnsureSuccessStatusCode();

        client.DefaultRequestHeaders.Add("X-Participant-Token", table.GuestToken);
        var early = await client.PostAsync($"/api/matches/{table.MatchId}/turns/current/advance", null);
        Assert.Equal(HttpStatusCode.Forbidden, early.StatusCode);
        client.DefaultRequestHeaders.Remove("X-Participant-Token");

        (await client.PostAsJsonAsync($"/api/matches/{table.MatchId}/turns/current/cease-fire", new CeaseFireRequest(table.OwnerToken, table.BlueShip), JsonOptions)).EnsureSuccessStatusCode();
        (await client.PostAsJsonAsync($"/api/matches/{table.MatchId}/turns/current/cease-fire", new CeaseFireRequest(table.GuestToken, table.RedShip), JsonOptions)).EnsureSuccessStatusCode();
        client.DefaultRequestHeaders.Add("X-Participant-Token", table.GuestToken);
        var response = await client.PostAsync($"/api/matches/{table.MatchId}/turns/current/advance", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var snapshot = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        Assert.Equal(2, snapshot.GetProperty("turnNumber").GetInt32());
    }

    private sealed class Table
    {
        public required InMemoryMatchService Service { get; init; }
        public Guid MatchId { get; init; }
        public required string OwnerToken { get; init; }
        public required string GuestToken { get; init; }
        public Guid BlueShip { get; init; }
        public Guid RedShip { get; init; }

        public static Table Create()
        {
            // Invented ship statistics and movement orders exercise flow only; TestRules.Invented supplies the test profile.
            var service = new InMemoryMatchService(_ => 4);
            var owner = service.CreateMatch(new CreateMatchRequest("Blue", "Auto Move API", 72, 48, Rules: TestRules.Invented));
            var guest = service.JoinMatch(new JoinMatchRequest(owner.JoinCode, "Red"));
            var blueFleet = service.CreateFleet(owner.MatchId, new CreateFleetRequest(owner.ParticipantToken, "Blue fleet", null)).Fleets.Single(f => f.OwnerParticipantId == owner.ParticipantId);
            var redFleet = service.CreateFleet(owner.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Red fleet", null)).Fleets.Single(f => f.OwnerParticipantId == guest.ParticipantId);
            var blue = service.CreateShip(blueFleet.Id, new CreateShipRequest(owner.ParticipantToken, "Blue ship", "Test", 4, 4, 1, 4, 0, StartX: 10, StartY: 10, Weapons: [new WeaponMountDto(Guid.NewGuid(), "Invented mount", 1, 1, [FiringArc.Fore])], FireControlMax: 1)).Ships.Single(s => s.Name == "Blue ship");
            var red = service.CreateShip(redFleet.Id, new CreateShipRequest(guest.ParticipantToken, "Red ship", "Test", 4, 4, 1, 4, 0, StartX: 30, StartY: 10, Weapons: [new WeaponMountDto(Guid.NewGuid(), "Invented mount", 1, 1, [FiringArc.Fore])], FireControlMax: 1)).Ships.Single(s => s.Name == "Red ship");
            service.SetReady(owner.MatchId, owner.ParticipantToken, true);
            service.SetReady(owner.MatchId, guest.ParticipantToken, true);
            service.StartMatch(owner.MatchId, new StartMatchRequest(owner.ParticipantToken));
            return new Table { Service = service, MatchId = owner.MatchId, OwnerToken = owner.ParticipantToken, GuestToken = guest.ParticipantToken, BlueShip = blue.Id, RedShip = red.Id };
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

        public async Task LockThroughHttp(HttpClient client)
        {
            var order = new MovementOrder(0, 0, TurnDirection.None);
            (await client.PostAsJsonAsync($"/api/matches/{MatchId}/turns/current/orders/commit", new CommitOrderRequest(OwnerToken, BlueShip, order, "invented-blue-salt"), JsonOptions)).EnsureSuccessStatusCode();
            (await client.PostAsJsonAsync($"/api/matches/{MatchId}/turns/current/orders/commit", new CommitOrderRequest(GuestToken, RedShip, order, "invented-red-salt"), JsonOptions)).EnsureSuccessStatusCode();
        }

        public Task<HttpResponseMessage> RevealThroughHttp(HttpClient client, string token, Guid ship, string salt) =>
            client.PostAsJsonAsync($"/api/matches/{MatchId}/turns/current/orders/reveal", new RevealOrderRequest(token, ship, new MovementOrder(0, 0, TurnDirection.None), salt), JsonOptions);
    }
}
