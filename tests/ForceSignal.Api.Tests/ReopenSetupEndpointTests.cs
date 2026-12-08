using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using ForceSignal.Domain.Rules;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace ForceSignal.Api.Tests;

public sealed class ReopenSetupEndpointTests
{
    private sealed record Table(Guid Id, string Host, string Guest, ShipDto Blue, ShipDto Red);

    [Fact]
    public async Task Test12_EndpointReopensForTheHostAndRefusesTheRest()
    {
        var service = new InMemoryMatchService(_ => 6);
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureTestServices(services =>
            {
                services.Remove(services.Single(d => d.ServiceType == typeof(IMatchService)));
                services.AddSingleton<IMatchService>(service);
            });
        });
        using var client = factory.CreateClient();

        var table = Create(service);
        using var opened = await client.PostAsJsonAsync($"/api/matches/{table.Id}/reopen-setup", new ReopenSetupRequest(table.Host));
        Assert.Equal(HttpStatusCode.OK, opened.StatusCode);
        var jsonOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web)
        {
            Converters = { new JsonStringEnumConverter(namingPolicy: null, allowIntegerValues: false) },
        };
        Assert.Equal("FleetSetup", (await opened.Content.ReadFromJsonAsync<MatchSnapshotDto>(jsonOptions))!.Phase);
        using var repeated = await client.PostAsJsonAsync($"/api/matches/{table.Id}/reopen-setup", new ReopenSetupRequest(table.Host));
        Assert.Equal(HttpStatusCode.BadRequest, repeated.StatusCode);

        var guestTable = Create(service);
        using var guest = await client.PostAsJsonAsync($"/api/matches/{guestTable.Id}/reopen-setup", new ReopenSetupRequest(guestTable.Guest));
        Assert.Equal(HttpStatusCode.Forbidden, guest.StatusCode);

        var lockedTable = Create(service);
        service.CommitOrder(lockedTable.Id, new CommitOrderRequest(lockedTable.Host, lockedTable.Blue.Id,
            new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt"));
        using var locked = await client.PostAsJsonAsync($"/api/matches/{lockedTable.Id}/reopen-setup", new ReopenSetupRequest(lockedTable.Host));
        Assert.Equal(HttpStatusCode.BadRequest, locked.StatusCode);
        Assert.Contains("before any order is locked", await locked.Content.ReadAsStringAsync(), StringComparison.Ordinal);
    }

    private static Table Create(InMemoryMatchService service)
    {
        var host = service.CreateMatch(new CreateMatchRequest("Blue Admiral", "Endpoint test", 72, 48, Rules: TestRules.Invented));
        var guest = service.JoinMatch(new JoinMatchRequest(host.JoinCode, "Red Admiral"));
        var blueFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(host.ParticipantToken, "Blue fleet", null)).Fleets.Single(fleet => fleet.OwnerParticipantId == host.ParticipantId);
        var redFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Red fleet", null)).Fleets.Single(fleet => fleet.OwnerParticipantId == guest.ParticipantId);
        var blue = service.CreateShip(blueFleet.Id, new CreateShipRequest(host.ParticipantToken, "Blue ship", "Cruiser", 4, 0, 1, 12, 0)).Ships.Single(ship => ship.Name == "Blue ship");
        var red = service.CreateShip(redFleet.Id, new CreateShipRequest(guest.ParticipantToken, "Red ship", "Cruiser", 4, 0, 1, 12, 0)).Ships.Single(ship => ship.Name == "Red ship");
        service.SetReady(host.MatchId, host.ParticipantToken, true);
        service.SetReady(host.MatchId, guest.ParticipantToken, true);
        service.StartMatch(host.MatchId, new StartMatchRequest(host.ParticipantToken));
        return new Table(host.MatchId, host.ParticipantToken, guest.ParticipantToken, blue, red);
    }
}
