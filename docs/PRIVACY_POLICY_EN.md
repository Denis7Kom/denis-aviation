# Privacy and notification policy

Version 2.13 · effective from publication · Denis Aviation website (https://denis7kom.github.io/denis-aviation/)

This is the English text of [the Russian policy](PRIVACY_POLICY.md) of the same version. The page `privacy/` shows Russian to Russian readers and English to readers of the English and Italian site. A change is made in both texts at once (DA-FR-134).

## 1. Who is responsible for the data

The website is run by Denis Komarov, a private individual (the “owner”). You can get in touch through the “Contacts” page of the website. The website is non-commercial, made for entertainment and connected with flight simulation.

## 2. Consent

By creating an account with Google you agree to this policy, including notifications about requests, tickets and flights through the channels you have turned on: push, email, Telegram. No separate consent is needed for each channel. You turn every channel on yourself and can turn it off at any time (section 7). If the policy changes, the website asks you to accept the new version at your next sign-in.

## 3. What data is stored and why

| Data                                                                                                                | Source                                                              | Purpose                                                                                     |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Google account identifier and verified email address                                                                | Sign-in with Google                                                 | To recognise you and show only your own tickets and requests                                |
| Nickname                                                                                                            | You enter it                                                        | Shown in your account; in the public top three under the terms of section 5                 |
| Tickets: flight, seat, class, gate, passenger name, contact                                                         | Booking form                                                        | Booking and the passenger list of the flight; the name is visible on your seat (section 5)  |
| Flight hours, SkyClub tier, flight log                                                                              | Calculated by the website from completed flights                    | Your account and the ranking                                                                |
| Flight or air traffic control requests: type, network, date, time, callsign, route, contact, notes, status, replies | Request form                                                        | To consider the request and reply                                                           |
| Browser notification token                                                                                          | Your permission in the browser                                      | To send push notifications                                                                  |
| Telegram chat identifier and language of the messages                                                               | You connect the bot                                                 | To send messages in Telegram                                                                |
| Google account email address and language of the letters                                                            | You turn email on in your profile                                   | To send letters with notifications and tickets                                              |
| Records of sent notifications: ticket number or flight, and time                                                    | Sending of notifications                                            | Not to send the same thing twice                                                            |
| Your choice in the vote for a destination                                                                           | You vote on the “Flights” page                                      | To count one vote; everybody sees only the number of votes                                  |
| Your choice to be told about ticket sales for new flights                                                           | You turn it on in your profile                                      | To send this notification only to those who asked for it                                    |
| Version of the accepted policy and time of acceptance                                                               | Sign-in with Google                                                 | To confirm consent                                                                          |
| For the staff: account identifier, name, rights and the signature under the release of a flight                     | The owner enters the name and the rights, you accept the invitation | Check the rights and know who released a flight; the passengers of this flight see the name |
| Log of the actions of the administrator and the staff: account identifier, action, time                             | Admin panel                                                         | Control of changes                                                                          |

After signing in, the menu shows the photo of your Google account. The browser reads it directly from the Google server. Only you see it; the website neither copies nor stores it.

The website has no advertising or analytics trackers. Data is not sold.

## 4. Which notifications are sent

- A change in the status of your request and a reply to it.
- Your ticket after booking.
- A change of the departure or arrival gate of a flight for which you hold a confirmed ticket.
- A change of aircraft on a flight for which you hold a ticket: the new ticket and seat, or the cancellation of the ticket when there are not enough seats.
- The cancellation of a flight for which you hold a ticket, its new departure time, or the cancellation of your ticket by the administrator.
- The opening of check-in for a flight, once per flight.
- The start of ticket sales for new flights, only if you have turned this topic on in the settings. It is off until you turn it on yourself.

Every notification is sent to all the channels you have turned on. The message contains the status, a short text of the reply, the gate number, or the flight with the date, time, aircraft and seat, and a link to the website. The passenger name appears only in the letter with the ticket. If purchase notices are enabled, the owner of the website receives one summary per flight around 30 minutes before departure: route, departure time and count of valid tickets, without passenger names or seats. It arrives in the enabled Telegram, email and push channels. Your contact and email are not sent through Telegram or push. Letters go only to the address of your Google account. There is no advertising.

## 5. Public ranking and the name on your seat

The nickname, tier and confirmed flight hours of the three best passengers are shown on the booking page. Initials are visible on your seat. While the flight is open for booking, every visitor may see the full ticket name or nickname, seat number and cabin class on hover, focus or tap. If you do not want to show your real name, choose a nickname in your SkyClub profile before purchase. The owner can hide a passenger: they leave the top three and their seat has no name. If you do not want to take part, delete your data (section 7).

The all-time hours podium retains previously public historical records: nickname, legacy tier and historical hours. New SkyClub 2.0 statistics are visible only for passengers who opt in from their account. Nickname, LVL, status, hours, completed flights and earned XP may appear in the top three and on a passenger card. Explicit opt-out hides the passenger from the historical podium too. SkyMiles balances and reserves are private
to the account holder. You can opt out of the 2.0 ranking from your account.

After booking closes, only passengers with a valid ticket for the same flight can see its cabin until the flight ends. New tickets bought under version 2.13 show initials on the seat; the full ticket name or nickname, seat number and cabin class are available on hover, focus or tap. This rule is accepted when obtaining the new ticket and does not change tickets already issued: for version 2.12 only initials are available after sales close; for earlier tickets the name or nickname is shown only with the separately given consent, otherwise the occupied seat remains unnamed.

## 6. Who processes the data and where

The website is hosted on GitHub Pages. The server part runs on Cloudflare Workers with a D1 database. Accounts, tickets and requests are stored by Google Firebase (Authentication and Firestore). Push notifications are delivered by Firebase Cloud Messaging, Telegram messages by Telegram, letters by Brevo (France), which receives the address, subject and text of the letter. Brevo counts letter openings and link clicks only anonymously, without linking them to the recipient. The ticket file is created in your browser and is not sent anywhere. These services may process data outside your country. The owner has access to the data only to run the website. The owner can give a part of this access to members of the staff whom they invite themselves. Depending on the rights, a member of the staff sees the names of passengers with seats and ticket numbers, and the requests with the contact and the notes from the form. They do not see the email address of your account and cannot delete your data or cancel a ticket. When they release a flight for departure, the passengers of this flight see their name and the time of the release on the ticket.

## 7. Your rights and how to use them

- Turn a channel off: in your account, under “Profile and settings”, turn off push, email or Telegram.
- Turn off notifications about new flights: in the same place turn off “Tickets for new flights”.
- Delete your data: the delete button in your account removes tickets, contacts, the profile, flight hours, log entries, the choice in the vote and the notification topic, the email address, the Telegram chat and the push devices; taken seats remain without a name. If you are a member of the staff, your rights and your name in signatures are removed.
- Find out what is stored about you: the data is visible in your account; you can ask the owner for a full copy.
- Withdraw consent: delete your data; no notifications are sent after that.

## 8. How long data is kept

Data is kept for as long as the account exists. Tokens of devices that no longer accept messages are deleted automatically. The Telegram chat is deleted when you disconnect or block the bot; the email address is removed from notifications when you turn the channel off. The contact from the booking form is kept for 30 days. The log of the actions of the administrator and the staff is kept after your data is deleted: it holds the action, the time and the account identifier, without a name.

## 9. Security

Access to the data is checked on the server through Google sign-in. Bot secrets and keys are not stored in the repository. Please report a vulnerability privately through the Security section of the repository.

## 10. Changes

A new version of the policy is published on the page `privacy/` with its date. The history of versions is kept in the repository.
